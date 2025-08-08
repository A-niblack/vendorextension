class VendorSearchService {
  constructor() {
    this.functionUrl = 'https://func-vendorsearch-dotnet.azurewebsites.net/api/StartSearchHttp';
    this.activeSearches = new Map();
    this.debug = true; // Debug flag for verbose logging
  }

  // Start a new vendor search
  async startSearch(partNumber) {
    try {
      console.log(`Starting vendor search for: ${partNumber}`);
      
      const response = await fetch(this.functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: partNumber })
      });
      if (!response.ok) {
        throw new Error(`Vendor search failed: ${response.status} ${response.statusText}`);
      }
      const data = await response.json();
      console.log(`Vendor search initiated. Search ID: ${data.searchId}`);
      console.log(`WebSocket URL: ${data.pubSubClientUrl}`);
      return {
        searchId: data.searchId,
        webSocketUrl: data.pubSubClientUrl,
        message: data.message
      };
    } catch (error) {
      console.error('Vendor search failed:', error);
      throw error;
    }
  }

  // Optimized Azure Web PubSub v1 connection
  connectToResults(searchId, webSocketUrl, callbacks = {}) {
    return new Promise((resolve, reject) => {
      console.log(`[${new Date().toISOString()}] Connecting with Azure Web PubSub v1 protocol...`);
      
      // Parse URL and token (wrap in debug)
      try {
        const url = new URL(webSocketUrl);
        if (this.debug) {
          console.log('Connection details:', {
            hostname: url.hostname,
            port: url.port || 443,
            protocol: url.protocol,
            pathname: url.pathname
          });
        }
        
        // Decode and validate token
        const token = url.searchParams.get('access_token');
        if (token) {
          const decoded = this.decodeJWT(token);
          if (decoded) {
            const expiryTime = new Date(decoded.exp * 1000);
            const now = new Date();
            const timeUntilExpiry = (expiryTime - now) / 1000 / 60; // minutes
            
            if (this.debug) {
              console.log('Token validation:', {
                isValid: true,
                expiresAt: expiryTime.toISOString(),
                expiresInMinutes: Math.round(timeUntilExpiry * 10) / 10,
                isExpired: timeUntilExpiry <= 0,
                groups: decoded.webpubsub?.group || decoded['webpubsub.group']
              });
            }
            
            if (timeUntilExpiry <= 0) {
              console.error('Token is already expired!');
              reject(new Error('JWT token is expired'));
              return;
            }
          }
        }
      } catch (error) {
        console.error('URL parsing error:', error);
      }

      // Create WebSocket with Azure Web PubSub v1 protocol
      const ws = new WebSocket(webSocketUrl, ['json.webpubsub.azure.v1']);
      this.activeSearches.set(searchId, ws);

      let isConnected = false;
      let isJoinedToGroup = false;
      let heartbeatInterval = null;
      let reconnectAttempts = 0;
      const maxReconnectAttempts = 3;
      const reconnectDelay = 5000; // 5 seconds

      // Connection timeout
      const timeoutId = setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING) {
          console.error('Azure Web PubSub connection timeout after 15 seconds');
          ws.close(1000, 'Connection timeout');
          reject(new Error('WebSocket connection timeout'));
        }
      }, 15000);

      ws.onopen = (event) => {
        clearTimeout(timeoutId);
        isConnected = true;
        if (this.debug) console.log('Azure Web PubSub v1 connected successfully!');
        if (this.debug) console.log('Connection details:', {
          readyState: ws.readyState,
          protocol: ws.protocol,
          extensions: ws.extensions
        });

        // Set up heartbeat (every 30 seconds)
        heartbeatInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
              if (this.debug) console.log('Sent heartbeat ping');
            } catch (error) {
              console.warn('Failed to send heartbeat:', error);
            }
          }
        }, 30000);

        chrome.runtime.sendMessage({
          type: 'VENDOR_SEARCH_PROGRESS',
          message: 'Connected to Azure Web PubSub...'
        }).catch(() => {});
        
        if (callbacks.onConnected) callbacks.onConnected();
        resolve(ws);
      };

   // ... (rest of the file unchanged)

// In connectToResults, update ws.onmessage:
ws.onmessage = (event) => {
    if (this.debug) console.log('Azure Web PubSub message received:', event.data);
    
    try {
        const message = JSON.parse(event.data);
        if (this.debug) console.log('Parsed message:', {
            type: message.type,
            event: message.event,
            from: message.from,
            hasData: !!message.data
        });
        
        // Handle Azure Web PubSub system messages
        if (message.type === 'system') {
            if (message.event === 'connected') {
                console.log('Azure Web PubSub system connection established');
                isJoinedToGroup = true;
                chrome.runtime.sendMessage({
                    type: 'VENDOR_SEARCH_PROGRESS',         
                    message: 'Connected and auto-joined group, waiting for results...'
                }).catch(() => {});
            } else if (message.event === 'disconnected') {
                console.log('Azure Web PubSub disconnected:', message.message);
            }
            return;
        }  
        
        // Handle acknowledgments (simplified; only relevant if manual join is used in future)
        if (message.type === 'ack') {
            if (message.ackId === 1) {
                if (message.success) {
                    isJoinedToGroup = true;
                    console.log('Successfully joined search group');

                    chrome.runtime.sendMessage({
                        type: 'VENDOR_SEARCH_PROGRESS',
                        message: 'Joined search group, waiting for results...'
                    }).catch(() => {});

                    // Add 5-minute timeout for results after successful join
                    const searchTimeout = setTimeout(() => {
                        console.error('Search timed out after 5 minutes');
                        ws.close(1000, 'Search timeout');
                        if (callbacks.onError) callbacks.onError('Search timed out');
                    }, 300000); // 5 minutes
                    
                    // Clear timeout on complete or error (preserve existing handlers)
                    const originalOnCompleted = callbacks.onCompleted || (() => {});
                    callbacks.onCompleted = (...args) => {
                        clearTimeout(searchTimeout);
                        originalOnCompleted(...args);
                    };
                    const originalOnError = callbacks.onError || (() => {});
                    callbacks.onError = (error, ...args) => {
                        clearTimeout(searchTimeout);
                        originalOnError(error, ...args);
                    };
                } else {
                    console.error('Failed to join group:', message.error?.message || 'Unknown error');
                    if (callbacks.onError) callbacks.onError(message.error?.message || 'Group join failed');
                }
            }
            return;
        }

        // Handle ping/pong for heartbeat
        if (message.type === 'pong') {
            console.log('Received heartbeat pong');
            return;
        }
        
        // Handle vendor search result messages
        if (message.type === 'message' && (message.from === 'group' || message.from === 'server')) {
            const payload = message.data; // Direct payload object {vendor, data, isCached, timestamp}
            console.log('Server message data:', payload);
            
            if (payload && payload.vendor === 'COMPLETE') {
                console.log('Vendor search completed successfully');
                
                chrome.runtime.sendMessage({
                    type: 'VENDOR_SEARCH_COMPLETE',
                    searchId: searchId
                }).catch(() => {});
                
                if (callbacks.onCompleted) callbacks.onCompleted();
                
            } else if (payload && payload.vendor === 'ORCH_LOG') {  // New: Handle orchestrator logs
                // Log to browser console with timestamp
                const logMsg = payload.data?.message || 'Unknown log message';
                console.log(`[ORCH_LOG ${new Date(payload.timestamp).toISOString()}]: ${logMsg}`);
                
            } else if (payload && payload.vendor) {
                console.log(`Vendor result from ${payload.vendor}:`, payload.data);
                
                chrome.runtime.sendMessage({
                    type: 'VENDOR_SEARCH_RESULT',
                    vendor: payload.vendor,
                    status: payload.data.Status, // Access from ScrapeResult
                    summary: payload.data.Summary,
                    details: payload.data.Details,
                    isCached: payload.isCached
                }).catch(() => {});
                
                if (callbacks.onResult) callbacks.onResult(payload.vendor, payload.data, payload.isCached);
                
            } else {
                console.error('Unexpected payload format:', payload);
                
                chrome.runtime.sendMessage({
                    type: 'VENDOR_SEARCH_ERROR',
                    error: 'Unexpected message format'
                }).catch(() => {});
                
                if (callbacks.onError) callbacks.onError('Unexpected message format');
            }
        } else {
            console.log('Unhandled message type:', message.type);
        }
        
    } catch (error) {
        console.error('Message parsing error:', error);
        console.log('Raw message that failed to parse:', event.data);
    }
};


      // Add reconnection logic on close if abnormal
      ws.onclose = (event) => {
        clearTimeout(timeoutId);
        if (heartbeatInterval) {
          clearInterval(heartbeatInterval);
        }
        
        console.log('Azure Web PubSub connection closed:', {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
          wasConnected: isConnected,
          wasJoinedToGroup: isJoinedToGroup,
          meaning: this.getCloseCodeMeaning(event.code)
        });
        
        this.activeSearches.delete(searchId);
        
        chrome.runtime.sendMessage({
          type: 'VENDOR_SEARCH_DISCONNECTED',
          searchId: searchId
        }).catch(() => {});
        
        if (callbacks.onDisconnected) callbacks.onDisconnected(event);
        
        // Reconnect if abnormal close and attempts remain
        if (!event.wasClean && reconnectAttempts < maxReconnectAttempts) {
          reconnectAttempts++;
          console.log(`Reconnecting attempt ${reconnectAttempts}/${maxReconnectAttempts} in ${reconnectDelay/1000} seconds...`);
          setTimeout(() => {
            connectToResults(searchId, webSocketUrl, callbacks); // Recursive reconnect
          }, reconnectDelay);
        } else if (reconnectAttempts >= maxReconnectAttempts) {
          console.error('Max reconnect attempts reached');
          if (callbacks.onError) callbacks.onError('Max reconnect attempts reached');
        }
      };

      ws.onerror = (error) => {
        clearTimeout(timeoutId);
        if (heartbeatInterval) {
          clearInterval(heartbeatInterval);
        }
        
        console.error('Azure Web PubSub WebSocket error:', error);
        console.log('Error context:', {
          readyState: ws.readyState,
          readyStateText: this.getReadyStateText(ws.readyState),
          wasConnected: isConnected
        });
        
        chrome.runtime.sendMessage({
          type: 'VENDOR_SEARCH_ERROR',
          error: 'Azure Web PubSub connection error'
        }).catch(() => {});
        
        if (callbacks.onError) callbacks.onError('Connection error');
        
        if (!isConnected) {
          reject(error);
        }
      };
    });
  }

  // Helper method to decode JWT tokens
  decodeJWT(token) {
    try {
      const parts = token.split('.');
      const payload = parts[1];
      const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(decoded);
    } catch (error) {
      console.error('JWT decode error:', error);
      return null;
    }
  }

  // Helper method to get WebSocket ready state text
  getReadyStateText(readyState) {
    const states = { 0: 'CONNECTING', 1: 'OPEN', 2: 'CLOSING', 3: 'CLOSED' };
    return states[readyState] || 'UNKNOWN';
  }

  // Helper method to get close code meaning
  getCloseCodeMeaning(code) {
    const codes = {
      1000: 'Normal Closure',
      1001: 'Going Away',
      1002: 'Protocol Error',
      1003: 'Unsupported Data',
      1006: 'Abnormal Closure (network/server error)',
      1007: 'Invalid Data',
      1008: 'Policy Violation',
      1011: 'Internal Error'
    };
    return codes[code] || `Unknown code: ${code}`;
  }

  // Disconnect a specific search
  disconnectSearch(searchId) {
    const ws = this.activeSearches.get(searchId);
    if (ws) {
      console.log(`Disconnecting search: ${searchId}`);
      ws.close(1000, 'User requested disconnect');
      this.activeSearches.delete(searchId);
    }
  }

  // Disconnect all active searches
  disconnectAll() {
    console.log(`Disconnecting ${this.activeSearches.size} active searches`);
    for (const [searchId, ws] of this.activeSearches) {
      ws.close(1000, 'Disconnecting all searches');
    }
    this.activeSearches.clear();
  }

  // Get connection status
  getConnectionStatus(searchId) {
    const ws = this.activeSearches.get(searchId);
    if (!ws) return 'Not found';
    
    const states = { 0: 'CONNECTING', 1: 'OPEN', 2: 'CLOSING', 3: 'CLOSED' };
    return states[ws.readyState] || 'UNKNOWN';
  }

  // Static method to save recent vendor searches
  static async saveRecentVendorSearch(partNumber, results) {
    try {
      const recent = await this.getRecentVendorSearches();
      recent.unshift({
        partNumber,
        timestamp: Date.now(),
        results: results.map(r => ({
          vendor: r.vendor,
          status: r.status,
          summary: r.summary ? r.summary.substring(0, 100) : 'No summary'
        }))
      });
      
      const trimmed = recent.slice(0, 10);
      await chrome.storage.local.set({ recentVendorSearches: trimmed });
      console.log('Saved recent vendor search:', partNumber);
    } catch (error) {
      console.warn('Failed to save recent vendor search:', error);
    }
  }

  // Static method to get recent vendor searches
  static async getRecentVendorSearches() {
    try {
      const result = await chrome.storage.local.get(['recentVendorSearches']);
      return result.recentVendorSearches || [];
    } catch (error) {
      console.warn('Failed to get recent vendor searches:', error);
      return [];
    }
  }

  // Static method to clear recent vendor searches
  static async clearRecentVendorSearches() {
    try {
      await chrome.storage.local.remove(['recentVendorSearches']);
      console.log('Cleared recent vendor searches');
    } catch (error) {
      console.warn('Failed to clear recent vendor searches:', error);
    }
  }
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VendorSearchService;
}

// Make available globally for extension use
window.VendorSearchService = VendorSearchService;