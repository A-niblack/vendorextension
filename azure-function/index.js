const { DefaultAzureCredential } = require("@azure/identity");
const { SecretClient } = require("@azure/keyvault-secrets");
const fetch = require('node-fetch');

// --- Embedded Component Part Data (No changes here) ---

const fordEngineData = [
    { "Engine": "6.9L IDI V8 Diesel (Indirect Injection, Naturally Aspirated)", "VIN Code": "1", "Years": "1983-1987", "Displacement": "6.9L", "Cylinders": "V8", "Manufacturer": "International Harvester/Navistar", "HP/Torque": "170 hp / 315 lb-ft", "Models": "F-250, F-350, E-350 (vans)", "Notes": "First Ford diesel in F-Series; also in some incomplete chassis.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A (Naturally Aspirated)", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" },
    { "Engine": "7.3L IDI V8 Diesel (Indirect Injection)", "VIN Code": "M", "Years": "1988-1994", "Displacement": "7.3L", "Cylinders": "V8", "Manufacturer": "International Harvester/Navistar", "HP/Torque": "185-190 hp / 360-388 lb-ft", "Models": "F-250, F-350, E-350", "Notes": "Naturally aspirated; also in incomplete vehicles.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A (Naturally Aspirated)", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" },
    { "Engine": "7.3L IDI V8 Diesel (Indirect Injection)", "VIN Code": "K", "Years": "1993-1994", "Displacement": "7.3L", "Cylinders": "V8", "Manufacturer": "International Harvester/Navistar", "HP/Torque": "190 hp / 395 lb-ft", "Models": "F-250, F-350", "Notes": "Factory turbocharged IDI variant.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" },
    { "Engine": "7.3L Power Stroke V8 Turbo Diesel (Direct Injection)", "VIN Code": "F", "Years": "1994-2003", "Displacement": "7.3L", "Cylinders": "V8", "Manufacturer": "Navistar (International)", "HP/Torque": "210-275 hp / 425-525 lb-ft (varies by year/tuning)", "Models": "F-250/F-350/F-450 Super Duty, Excursion, E-350/E-450", "Notes": "First Power Stroke; turbocharged; 1994 was split year (IDI to DI); also in incomplete chassis; Navistar turbo variant rated 215-235 hp in some commercial apps.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" },
    { "Engine": "7.3L Power Stroke V8 Turbo Diesel (Direct Injection)", "VIN Code": "5, 6", "Years": "1999-2003", "Displacement": "7.3L", "Cylinders": "V8", "Manufacturer": "International Truck and Engine Co. (Power Stroke)", "HP/Torque": "210 hp / 520 lb-ft", "Models": "Medium/heavy-duty trucks (e.g., F-650 incomplete)", "Notes": "Commercial variants; code 6 may indicate specific tuning.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" },
    { "Engine": "6.0L Power Stroke V8 Turbo Diesel", "VIN Code": "P", "Years": "2003-2007", "Displacement": "6.0L", "Cylinders": "V8", "Manufacturer": "Navistar (International)", "HP/Torque": "325 hp / 560-570 lb-ft", "Models": "F-250/F-350/F-450/F-550 Super Duty, Excursion, E-350/E-450", "Notes": "Variable geometry turbo; also in incomplete chassis cabs. Known for head gasket issues; heads use 18mm dowels (2003-early 2004) or 20mm dowels (late 2004-2007). Turbos vary: early 2003 (13-blade turbine), mid-2004+ (10-blade). Injectors not interchangeable pre/post 9/22/2003. HPOP varies by year.", "Cylinder Head PN": "18mm: 1843080C98 (loaded); 20mm: 1855613C1 (loaded)", "Turbocharger PN": "2003: 3C3Z-6K682-CCRM (Garrett 725390-5006S); 2004-2005: 4C3Z-6K682-CDRM (743250-5025S); 2005.5-2007: 743250-5025S", "Fuel Injector PN": "Pre-9/22/2003: 3C3Z-9E527-AE; Post-9/22/2003: 4C3Z-9E527-AA (reman CN5019RM/CN5020RM)", "Fuel Pump PN": "2003-early 2004: 4C3Z-9A543-AARM (HPOP); 2004.5-2007: 5C3Z-9A543-ARM (HPOP)" },
    { "Engine": "6.4L Power Stroke V8 Turbo Diesel", "VIN Code": "R", "Years": "2008-2010", "Displacement": "6.4L", "Cylinders": "V8", "Manufacturer": "Navistar (International)", "HP/Torque": "350 hp / 650 lb-ft", "Models": "F-250/F-350/F-450/F-550 Super Duty", "Notes": "Twin-turbo; DPF emissions; available in incomplete vehicles. Twin turbos (high/low pressure).", "Cylinder Head PN": "8C3Z-6049-BRM (kit, loaded) or 1899235C91 (loaded)", "Turbocharger PN": "Set: 479514 / 8C3Z-6K682 (high: 8C3Z-6K682-BARM; low: 8C3Z-6K682-AARM)", "Fuel Injector PN": "8C3Z-9E527-DRM (reman CN-6017-RM)", "Fuel Pump PN": "8C3Z-9A543-DRM (HPFP)" },
    { "Engine": "6.7L Power Stroke V8 Turbo Diesel (\"Scorpion\")", "VIN Code": "C", "Years": "2011-present", "Displacement": "6.7L", "Cylinders": "V8", "Manufacturer": "Ford", "HP/Torque": "270 hp / 675 lb-ft", "Models": "F-650/F-750 (medium-duty), incomplete chassis", "Notes": "Standard output for Class 6 (GVWR 19,501-26,000 lbs); hydraulic brakes. Heads/turbos vary by year; 2011-2014 smaller turbo; 2015+ larger. CP4 HPFP prone to failure.", "Cylinder Head PN": "2011-2012: BC3Z-6049-A (left), BC3Z-6049-B (right); 2012+: JC3Z-6049-A (right, from 2/1/12)", "Turbocharger PN": "2011-2014: BC3Z-6K682-A (GT37VA); 2015-2016: FC3Z-6K682-A; 2017+: HC3Z-6K682-A (GT3788V)", "Fuel Injector PN": "2011-2014: BC3Z-9H529-A/B (reman CN-6050-RM); 2015-2019: FC3Z-9H529-A; 2020+: LC3Q-9K546-AC", "Fuel Pump PN": "2011-2014: BC3Z-9A543-A (HPFP); 2015-2019: FC3Z-9A543-A; 2020+: LC3Z-9A543-A; 2023+: PC3Z-9A543-A" },
    { "Engine": "6.7L Power Stroke V8 Turbo Diesel (\"Scorpion\")", "VIN Code": "E", "Years": "2011-present", "Displacement": "6.7L", "Cylinders": "V8", "Manufacturer": "Ford", "HP/Torque": "300 hp / 700 lb-ft", "Models": "F-650/F-750, incomplete chassis", "Notes": "Medium output for Class 7 (GVWR 26,001-33,000 lbs). Same part variations as Code C.", "Cylinder Head PN": "2011-2012: BC3Z-6049-A (left), BC3Z-6049-B (right); 2012+: JC3Z-6049-A (right, from 2/1/12)", "Turbocharger PN": "2011-2014: BC3Z-6K682-A (GT37VA); 2015-2016: FC3Z-6K682-A; 2017+: HC3Z-6K682-A (GT3788V)", "Fuel Injector PN": "2011-2014: BC3Z-9H529-A/B (reman CN-6050-RM); 2015-2019: FC3Z-9H529-A; 2020+: LC3Q-9K546-AC", "Fuel Pump PN": "2011-2014: BC3Z-9A543-A (HPFP); 2015-2019: FC3Z-9A543-A; 2020+: LC3Z-9A543-A; 2023+: PC3Z-9A543-A" },
    { "Engine": "6.7L Power Stroke V8 Turbo Diesel (\"Scorpion\")", "VIN Code": "M", "Years": "2023-present", "Displacement": "6.7L", "Cylinders": "V8", "Manufacturer": "Ford", "HP/Torque": "500 hp / 1,200 lb-ft", "Models": "F-250/F-350/F-450/F-550 Super Duty, incomplete chassis", "Notes": "High-output (HO) variant; upgraded turbo/injectors for heavy towing. Upgraded turbo and injectors vs. standard.", "Cylinder Head PN": "2011-2012: BC3Z-6049-A (left), BC3Z-6049-B (right); 2012+: JC3Z-6049-A (right, from 2/1/12) (but verify for HO reinforcements)", "Turbocharger PN": "Upgraded: HC3Z-6K682-A (larger GT3788V variant for HO)", "Fuel Injector PN": "Upgraded: LC3Q-9K546-AC (higher flow for HO)", "Fuel Pump PN": "2011-2014: BC3Z-9A543-A (HPFP); 2015-2019: FC3Z-9A543-A; 2020+: LC3Z-9A543-A; 2023+: PC3Z-9A543-A" },
    { "Engine": "6.7L Power Stroke V8 Turbo Diesel (\"Scorpion\")", "VIN Code": "T", "Years": "2011-present", "Displacement": "6.7L", "Cylinders": "V8", "Manufacturer": "Ford", "HP/Torque": "390-475 hp / 1,050 lb-ft (varies by year)", "Models": "F-250/F-350/F-450/F-550 Super Duty, incomplete chassis", "Notes": "Standard output; 440 hp in 2019; also in heavy trucks up to Class 7. Same part variations as Code C.", "Cylinder Head PN": "2011-2012: BC3Z-6049-A (left), BC3Z-6049-B (right); 2012+: JC3Z-6049-A (right, from 2/1/12)", "Turbocharger PN": "2011-2014: BC3Z-6K682-A (GT37VA); 2015-2016: FC3Z-6K682-A; 2017+: HC3Z-6K682-A (GT3788V)", "Fuel Injector PN": "2011-2014: BC3Z-9H529-A/B (reman CN-6050-RM); 2015-2019: FC3Z-9H529-A; 2020+: LC3Q-9K546-AC", "Fuel Pump PN": "2011-2014: BC3Z-9A543-A (HPFP); 2015-2019: FC3Z-9A543-A; 2020+: LC3Z-9A543-A; 2023+: PC3Z-9A543-A" },
    { "Engine": "6.7L Power Stroke V8 Turbo Diesel (\"Scorpion\")", "VIN Code": "X", "Years": "2011-present", "Displacement": "6.7L", "Cylinders": "V8", "Manufacturer": "Ford", "HP/Torque": "330 hp / 725 lb-ft", "Models": "F-650/F-750, incomplete chassis", "Notes": "High output for Class 8 (GVWR 33,001-55,000 lbs); air brakes. Same part variations as Code C.", "Cylinder Head PN": "2011-2012: BC3Z-6049-A (left), BC3Z-6049-B (right); 2012+: JC3Z-6049-A (right, from 2/1/12)", "Turbocharger PN": "2011-2014: BC3Z-6K682-A (GT37VA); 2015-2016: FC3Z-6K682-A; 2017+: HC3Z-6K682-A (GT3788V)", "Fuel Injector PN": "2011-2014: BC3Z-9H529-A/B (reman CN-6050-RM); 2015-2019: FC3Z-9H529-A; 2020+: LC3Q-9K546-AC", "Fuel Pump PN": "2011-2014: BC3Z-9A543-A (HPFP); 2015-2019: FC3Z-9A543-A; 2020+: LC3Z-9A543-A; 2023+: PC3Z-9A543-A" },
    { "Engine": "3.2L I5 Turbo Diesel (\"Duratorq\")", "VIN Code": "V", "Years": "2015-2019", "Displacement": "3.2L", "Cylinders": "I5 (Inline 5)", "Manufacturer": "Ford", "HP/Torque": "185 hp / 350 lb-ft", "Models": "Transit (cargo/passenger vans)", "Notes": "Rare in U.S.; more common internationally; not in trucks.", "Cylinder Head PN": "N/A", "Turbocharger PN": "N/A", "Fuel Injector PN": "N/A", "Fuel Pump PN": "N/A" }
];

const chevroletEngineData = [
    { "VIN Code": "1", "Years": "2001-2004", "RPO": "LB7", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX (GM/Isuzu JV)", "HP/Torque": "300 hp / 520 lb-ft", "Models": "Chevrolet Silverado 2500HD/3500, Kodiak; GMC Sierra 2500HD/3500, TopKick", "Notes": "Generation 1; first Duramax; common-rail; known for injector issues.", "Cylinder Head Part Numbers": "GM 97779548 (left), 97779547 (right)", "Turbocharger Part Numbers": "GM 97720748, 97307711; IHI RHG6 (OEM equivalent)", "Fuel Injector Part Numbers": "Bosch 0 986 435 502; GM 97729095, 97720661", "Fuel Pump Part Numbers": "GM 97720662; Bosch 0 986 437 303" },
    { "VIN Code": "2", "Years": "2004.5-2006", "RPO": "LLY", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "310-360 hp / 605-650 lb-ft", "Models": "Chevrolet Silverado 2500HD/3500, Kodiak; GMC Sierra 2500HD/3500, TopKick", "Notes": "Generation 2; variable geometry turbo; improved cooling.", "Cylinder Head Part Numbers": "GM 98045058 (left), 98045057 (right)", "Turbocharger Part Numbers": "Garrett 848212-5001S; GM/Isuzu 8973868233, 8973878962", "Fuel Injector Part Numbers": "Bosch 0 445 120 027, 0 986 435 504; GM 977890144", "Fuel Pump Part Numbers": "GM 97780091; Bosch 0 986 437 304" },
    { "VIN Code": "D", "Years": "2006-2007", "RPO": "LBZ", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "360 hp / 650 lb-ft", "Models": "Chevrolet Silverado 2500HD/3500, Kodiak, Express; GMC Sierra 2500HD/3500, TopKick, Savana", "Notes": "Generation 3; strengthened block; highly tunable.", "Cylinder Head Part Numbers": "GM 12606607 (left), 12606608 (right)", "Turbocharger Part Numbers": "Garrett 848212-5001S; GM 8980033661, 8980033662", "Fuel Injector Part Numbers": "Bosch 0 986 435 521, 0 445 120 042; GM 97361355", "Fuel Pump Part Numbers": "GM 97328733; Bosch 0 986 437 307" },
    { "VIN Code": "6", "Years": "2007.5-2010", "RPO": "LMM", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "365 hp / 660 lb-ft", "Models": "Chevrolet Silverado 2500HD/3500, Kodiak; GMC Sierra 2500HD/3500, TopKick", "Notes": "Generation 4; DPF emissions; last before DEF.", "Cylinder Head Part Numbers": "GM 12606607 (left), 12606608 (right)", "Turbocharger Part Numbers": "Garrett 848212-5001S; GM 19329915", "Fuel Injector Part Numbers": "Bosch 0 986 435 520, 0 445 120 082; GM 97780360, 98002368", "Fuel Pump Part Numbers": "GM 98002368; Bosch 0 986 437 320" },
    { "VIN Code": "8", "Years": "2011-2016", "RPO": "LML", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "397 hp / 765 lb-ft", "Models": "Chevrolet Silverado 2500HD/3500; GMC Sierra 2500HD/3500", "Notes": "Generation 5; DEF/SCR system; improved durability.", "Cylinder Head Part Numbers": "GM 12637710 (left), 12637709 (right)", "Turbocharger Part Numbers": "Garrett 848212-5002S; GM 12642314, 12642129, 12643546", "Fuel Injector Part Numbers": "Bosch 0 986 435 410, 0 445 117 010; GM 19256590", "Fuel Pump Part Numbers": "GM 12645102; Bosch 0 445 010 817" },
    { "VIN Code": "L", "Years": "2010-2016", "RPO": "LGH", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "350-397 hp / 700-765 lb-ft", "Models": "Chevrolet Express, Silverado chassis cabs; GMC Savana, Sierra chassis cabs", "Notes": "Van/chassis cab variant; detuned for commercial use; incomplete vehicles.", "Cylinder Head Part Numbers": "GM 12637710 (left), 12637709 (right)", "Turbocharger Part Numbers": "Garrett 848212-5003S (GT3582VA); GM 19419247", "Fuel Injector Part Numbers": "Bosch 0 986 435 409, 0 445 117 008; GM 12620535, 19210900, 19432812", "Fuel Pump Part Numbers": "GM 12645102; Bosch 0 445 010 817" },
    { "VIN Code": "Y", "Years": "2017-present", "RPO": "L5P", "Displacement": "6.6L", "Cylinders": "V8", "Manufacturer": "DMAX", "HP/Torque": "445-550 hp / 910-1,050 lb-ft (up to 2025+ tunings)", "Models": "Chevrolet Silverado 2500HD/3500/4500/5500; GMC Sierra 2500HD/3500/4500/5500", "Notes": "Generation 6; redesigned block; high-output options; available in chassis cabs/incomplete; 2025+ includes 10-speed Allison transmission.", "Cylinder Head Part Numbers": "GM 12689094 (example; confirm with dealer for exact)", "Turbocharger Part Numbers": "BorgWarner 12709881081; GM 12679694, 12683985, 12683993, 12689094, 12701782, 12708801, 12723305, 12709175", "Fuel Injector Part Numbers": "Denso DXD 51708, 12698552, 12678992, 12696966", "Fuel Pump Part Numbers": "GM 12678993; Denso 294050-0701" },
    { "VIN Code": "T", "Years": "2020-2022", "RPO": "LM2", "Displacement": "3.0L", "Cylinders": "I6", "Manufacturer": "GM", "HP/Torque": "277 hp / 460 lb-ft", "Models": "Chevrolet Silverado 1500, Tahoe, Suburban; GMC Sierra 1500, Yukon, Yukon XL", "Notes": "Generation 1; light-duty diesel for half-ton trucks/SUVs; belt-driven rear gear train.", "Cylinder Head Part Numbers": "N/A", "Turbocharger Part Numbers": "GM 40009289 (replaces 40009138)", "Fuel Injector Part Numbers": "GM/ACDelco 55506244", "Fuel Pump Part Numbers": "N/A" },
    { "VIN Code": "8", "Years": "2023-present", "RPO": "LZ0", "Displacement": "3.0L", "Cylinders": "I6", "Manufacturer": "GM", "HP/Torque": "305 hp / 495 lb-ft", "Models": "Chevrolet Silverado 1500, Tahoe, Suburban; GMC Sierra 1500, Yukon, Yukon XL", "Notes": "Generation 2; upgraded pistons and turbo; improved efficiency; 2025+ models include minor emissions updates.", "Cylinder Head Part Numbers": "N/A", "Turbocharger Part Numbers": "GM 40009289 (replaces 40009138)", "Fuel Injector Part Numbers": "GM 40009195", "Fuel Pump Part Numbers": "N/A" }
];

const dodgeEngineData = [
    { "Year Range": "1989-1990", "VIN Code (8th Digit)": "8", "Engine Description": "5.9L Cummins I6 Turbo Diesel (12-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (6BT)", "HP/Torque": "160 hp / 400 lb-ft", "Models": "D/W 250/350 (pre-Ram)", "Notes": "First Cummins in Dodge trucks; non-intercooled turbo.", "Cylinder Head Part Number": "3925400 (loaded assembly)", "Turbocharger Part Number": "3522778 (Holset H1C)", "Fuel Injector Part Number": "0432131837 (Bosch stock)", "Fuel Pump Part Number": "0460426140 (Bosch VE rotary)" },
    { "Year Range": "1991-1993", "VIN Code (8th Digit)": "8", "Engine Description": "5.9L Cummins I6 Turbo Diesel (12-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (6BT)", "HP/Torque": "175 hp / 420 lb-ft", "Models": "D/W 250/350 (pre-Ram)", "Notes": "Turbo-intercooled from 1991.", "Cylinder Head Part Number": "3925400 (loaded assembly)", "Turbocharger Part Number": "3522777 (Holset H1C)", "Fuel Injector Part Number": "0432131837 (Bosch stock)", "Fuel Pump Part Number": "0460426140 (Bosch VE rotary)" },
    { "Year Range": "1994", "VIN Code (8th Digit)": "C", "Engine Description": "5.9L Cummins I6 Turbo Diesel (12-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (6BT/ETB)", "HP/Torque": "160-175 hp / 400-420 lb-ft", "Models": "Ram 2500/3500", "Notes": "Turbo-intercooled; standard output.", "Cylinder Head Part Number": "R4934218 (loaded)", "Turbocharger Part Number": "3530716 (Holset WH1C)", "Fuel Injector Part Number": "0432191786 (Bosch stock)", "Fuel Pump Part Number": "0402736891 (Bosch P7100 inline)" },
    { "Year Range": "1995-1996", "VIN Code (8th Digit)": "C", "Engine Description": "5.9L Cummins I6 Turbo Diesel (12-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (6BT/ETB)", "HP/Torque": "160-175 hp / 400-420 lb-ft", "Models": "Ram 2500/3500", "Notes": "Turbo-intercooled; standard output.", "Cylinder Head Part Number": "R4934218 (loaded)", "Turbocharger Part Number": "3538416 (Holset HX35)", "Fuel Injector Part Number": "0432191786 (Bosch stock)", "Fuel Pump Part Number": "0402736891 (Bosch P7100 inline)" },
    { "Year Range": "1997-1998", "VIN Code (8th Digit)": "D", "Engine Description": "5.9L Cummins I6 Turbo Diesel (12-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (6BT/ETB)", "HP/Torque": "180-215 hp / 420-440 lb-ft", "Models": "Ram 2500/3500", "Notes": "Turbo-intercooled; improved injection pump; manual higher output.", "Cylinder Head Part Number": "R4934218 (loaded)", "Turbocharger Part Number": "3538416 (Holset HX35)", "Fuel Injector Part Number": "0432191786 (Bosch stock)", "Fuel Pump Part Number": "0402736891 (Bosch P7100 inline)" },
    { "Year Range": "1998.5-2000", "VIN Code (8th Digit)": "6", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETC)", "HP/Torque": "215-235 hp / 460-500 lb-ft", "Models": "Ram 2500/3500", "Notes": "Standard output (SO); VP44 pump; electronic controls.", "Cylinder Head Part Number": "R3947540 (loaded)", "Turbocharger Part Number": "3592766 (Holset HX35)", "Fuel Injector Part Number": "0432191629 (Bosch stock)", "Fuel Pump Part Number": "0470504022 (Bosch VP44)" },
    { "Year Range": "2001-2002 (SO)", "VIN Code (8th Digit)": "6", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETC)", "HP/Torque": "235 hp / 460 lb-ft", "Models": "Ram 2500/3500", "Notes": "Standard output (SO); VP44 pump.", "Cylinder Head Part Number": "R3947540 (loaded)", "Turbocharger Part Number": "3590104 (Holset HX35)", "Fuel Injector Part Number": "0432191629 (Bosch stock)", "Fuel Pump Part Number": "0470506008 (Bosch VP44)" },
    { "Year Range": "2001-2002 (HO Manual)", "VIN Code (8th Digit)": "7", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETH)", "HP/Torque": "245 hp / 505 lb-ft", "Models": "Ram 2500/3500", "Notes": "High output (HO) with NV5600 6-speed manual.", "Cylinder Head Part Number": "R3947540 (loaded)", "Turbocharger Part Number": "3590104 (Holset HX35)", "Fuel Injector Part Number": "0432191628 (Bosch stock)", "Fuel Pump Part Number": "0470506025 (Bosch VP44)" },
    { "Year Range": "2001-2002 (HO Auto)", "VIN Code (8th Digit)": "C", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Direct Injection)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETH)", "HP/Torque": "235 hp / 460 lb-ft", "Models": "Ram 2500/3500", "Notes": "High output (HO) with automatic transmission.", "Cylinder Head Part Number": "R3947540 (loaded)", "Turbocharger Part Number": "3599810 (Holset HY35)", "Fuel Injector Part Number": "0432191628 (Bosch stock)", "Fuel Pump Part Number": "0470506025 (Bosch VP44)" },
    { "Year Range": "2003-2004 (SO)", "VIN Code (8th Digit)": "6", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Common-Rail)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETC)", "HP/Torque": "250 hp / 460 lb-ft", "Models": "Ram 2500/3500", "Notes": "Standard output; Bosch CP3 pump; limited availability.", "Cylinder Head Part Number": "R4935779 (loaded)", "Turbocharger Part Number": "4035234 (Holset HX40)", "Fuel Injector Part Number": "0445120059 (Bosch common-rail)", "Fuel Pump Part Number": "0445020078 (Bosch CP3)" },
    { "Year Range": "2003-2004 (HO)", "VIN Code (8th Digit)": "C", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Common-Rail)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETH)", "HP/Torque": "305 hp / 555 lb-ft", "Models": "Ram 2500/3500", "Notes": "High output; Bosch CP3 pump.", "Cylinder Head Part Number": "R4935779 (loaded)", "Turbocharger Part Number": "4035044 (Holset HY35)", "Fuel Injector Part Number": "0445120059 (Bosch common-rail; reman alt 0986435503)", "Fuel Pump Part Number": "0445020078 (Bosch CP3)" },
    { "Year Range": "2004.5-2007", "VIN Code (8th Digit)": "C", "Engine Description": "5.9L Cummins I6 Turbo Diesel (24-Valve, Common-Rail)", "Displacement": "5.9L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETH)", "HP/Torque": "325 hp / 610 lb-ft", "Models": "Ram 2500/3500", "Notes": "High output; emissions updates; Bosch CP3 pump.", "Cylinder Head Part Number": "R4935779 (loaded)", "Turbocharger Part Number": "4036836 (Holset HE351CW)", "Fuel Injector Part Number": "0445120212 (Bosch common-rail; reman alt 0986435505)", "Fuel Pump Part Number": "0445020078 (Bosch CP3)" },
    { "Year Range": "2007.5-2010", "VIN Code (8th Digit)": "A", "Engine Description": "6.7L Cummins I6 Turbo Diesel (Common-Rail)", "Displacement": "6.7L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETJ)", "HP/Torque": "350 hp / 650 lb-ft", "Models": "Ram 2500/3500/4500/5500", "Notes": "First 6.7L; DPF emissions; chassis cab options.", "Cylinder Head Part Number": "4936700 (loaded)", "Turbocharger Part Number": "4043600 (Holset HE351VE VGT)", "Fuel Injector Part Number": "044512050 (Bosch common-rail)", "Fuel Pump Part Number": "0445020047 (Bosch CP3)" },
    { "Year Range": "2011-2012", "VIN Code (8th Digit)": "L", "Engine Description": "6.7L Cummins I6 Turbo Diesel (Common-Rail)", "Displacement": "6.7L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETJ, ETK, ETL)", "HP/Torque": "350 hp / 800 lb-ft", "Models": "Ram 2500/3500/4500/5500", "Notes": "SCR emissions; standard output (ETL).", "Cylinder Head Part Number": "5361605RX (reman loaded)", "Turbocharger Part Number": "5326058H (Holset HE351VE VGT)", "Fuel Injector Part Number": "0445120188 (Bosch, cab/chassis)", "Fuel Pump Part Number": "0445020146 (Bosch CP3)" },
    { "Year Range": "2013-2018", "VIN Code (8th Digit)": "L/8", "Engine Description": "6.7L Cummins I6 Turbo Diesel (Common-Rail)", "Displacement": "6.7L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETL, ETM)", "HP/Torque": "350-385 hp / 800-900 lb-ft", "Models": "Ram 2500/3500/4500/5500", "Notes": "SCR; standard (ETL) vs HO (ETM); code 8 in some HD configs.", "Cylinder Head Part Number": "5361605RX (reman loaded)", "Turbocharger Part Number": "5326058H (Holset HE351VE VGT)", "Fuel Injector Part Number": "0445120342 (Bosch common-rail)", "Fuel Pump Part Number": "0445020146 (Bosch CP3)" },
    { "Year Range": "2019-2024", "VIN Code (8th Digit)": "L", "Engine Description": "6.7L Cummins I6 Turbo Diesel (Common-Rail)", "Displacement": "6.7L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB/ETM, ETN)", "HP/Torque": "370-400 hp / 850-1000 lb-ft", "Models": "Ram 2500/3500/4500/5500", "Notes": "HO variants up to 400 hp / 1000 lb-ft; Aisin trans for HO.", "Cylinder Head Part Number": "5361605RX (reman loaded)", "Turbocharger Part Number": "68444771AA (Holset HE300VG VGT)", "Fuel Injector Part Number": "0445120342 (Bosch common-rail)", "Fuel Pump Part Number": "0445020300 (Bosch CP3)" },
    { "Year Range": "2025+", "VIN Code (8th Digit)": "L", "Engine Description": "6.7L Cummins I6 Turbo Diesel (Common-Rail, Next Gen)", "Displacement": "6.7L", "Cylinders": "I6", "Manufacturer": "Cummins (ISB)", "HP/Torque": "400-420 hp / 1000-1075 lb-ft", "Models": "Ram 2500/3500/4500/5500", "Notes": "Next-gen engine; variants: standard 400 hp / 1000 lb-ft, HO 420 hp / 1075 lb-ft; glow plugs replace grid heater; ZF 8-speed trans; entirely new design may require updated parts.", "Cylinder Head Part Number": "68724733AA (with valves)", "Turbocharger Part Number": "68724476AA", "Fuel Injector Part Number": "68724790AA", "Fuel Pump Part Number": "68723714AA (Bosch CP8)" }
];


module.exports = async function (context, req) {
    // Set CORS headers
    context.res = {
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
    };

    // Handle preflight OPTIONS requests
    if (req.method === 'OPTIONS') {
        context.res.status = 200;1
        return;
    }

    context.log('Function triggered:', req.method, req.url, 'Function:', context.executionContext.functionName);

    try {
        // Route based on which function was called
        if (context.executionContext.functionName === 'get-credentials') {
            return await handleCredentialRequest(context, req);
        } else {
            // This is the main lookup function
            return await handleLookupRequest(context, req);
        }
    } catch (err) {
        context.log.error('Function error:', err);
        context.res.status = 500;
        context.res.body = { 
            error: 'Internal server error',
            message: err.message,
            timestamp: new Date().toISOString()
        };
    }
};

// Handle VIN/Serial lookup requests
async function handleLookupRequest(context, req) {
    if (req.method === 'GET') {
        // Health check
        context.res.status = 200;
        context.res.body = { 
            message: 'Vendor Lookup Function is running',
            timestamp: new Date().toISOString(),
            endpoint: 'lookup'
        };
        return;
    }

    if (!req.body) {
        context.res.status = 400;
        context.res.body = { error: 'Request body is required' };
        return;
    }

    const { vendor, serial } = req.body;
    
    if (!vendor || !serial) {
        context.res.status = 400;
        context.res.body = { error: 'Both vendor and serial are required' };
        return;
    }

    context.log(`Processing ${vendor} lookup for serial: ${serial}`);

    if (vendor === 'vin') {
        return await handleVINLookup(context, serial);
    } else {
        // For serial numbers, return success
        context.res.status = 200;
        context.res.body = { 
            success: true,
            message: "Serial lookup ready for browser automation",
            vendor: vendor,
            serial: serial,
            timestamp: new Date().toISOString()
        };
    }
}

// --- CORRECTED HELPER FUNCTION ---
function findMatchingPartData(make, year, vinCode) {
    let dataSet;
    let vinCodeKey = 'VIN Code'; // Default key
    let yearKey = 'Years'; // Default key

    const upperMake = make.toUpperCase();

    if (upperMake === 'FORD') {
        dataSet = fordEngineData;
    } else if (upperMake === 'CHEVROLET' || upperMake === 'GMC') {
        dataSet = chevroletEngineData;
    } else if (upperMake === 'DODGE' || upperMake === 'RAM') {
        dataSet = dodgeEngineData;
        vinCodeKey = 'VIN Code (8th Digit)';
        yearKey = 'Year Range';
    } else {
        return null; // No data for this manufacturer
    }

    const numericYear = parseInt(year, 10);
    if (isNaN(numericYear)) return null;

    for (const row of dataSet) {
        const yearRange = row[yearKey] || '';
        const vinCodes = (row[vinCodeKey] || '').split('/').flatMap(part => part.split(',')).map(c => c.trim());

        // Check if VIN code matches
        if (vinCodes.includes(vinCode)) {
            // Check if year matches
            let yearMatch = false;
            const cleanedYearRange = yearRange.replace(/\s*\(.*\)\s*/g, '').trim();

            if (cleanedYearRange.includes('-')) {
                let [start, end] = cleanedYearRange.split('-').map(y => (y.trim().match(/\d+/) || [])[0]);
                start = parseInt(start, 10);
                end = end ? parseInt(end, 10) : new Date().getFullYear(); 
                if (cleanedYearRange.includes('present') || !end) end = new Date().getFullYear();

                if (!isNaN(start) && !isNaN(end) && numericYear >= start && numericYear <= end) {
                    yearMatch = true;
                }
            } else if (cleanedYearRange.includes('+')) {
                 const start = parseInt(cleanedYearRange.replace('+', ''), 10);
                 if (numericYear >= start) {
                    yearMatch = true;
                 }
            } else {
                const yearValue = (cleanedYearRange.match(/\d+/) || [])[0];
                if (yearValue && parseInt(yearValue, 10) === numericYear) {
                    yearMatch = true;
                }
            }
            
            if (yearMatch) {
                // Return a structured object of the matched row with robust key checking
                return {
                    description: row['Engine'] || row['Engine Description'] || 'N/A',
                    manufacturer: row['Manufacturer'] || 'N/A',
                    hpTorque: row['HP/Torque'] || 'N/A',
                    notes: row['Notes'] || 'N/A',
                    partNumbers: {
                        cylinderHead: row['Cylinder Head PN'] || row['Cylinder Head Part Numbers'] || row['Cylinder Head Part Number'] || 'N/A',
                        turbocharger: row['Turbocharger PN'] || row['Turbocharger Part Numbers'] || row['Turbocharger Part Number'] || 'N/A',
                        fuelInjector: row['Fuel Injector PN'] || row['Fuel Injector Part Numbers'] || row['Fuel Injector Part Number'] || 'N/A',
                        fuelPump: row['Fuel Pump PN'] || row['Fuel Pump Part Numbers'] || row['Fuel Pump Part Number'] || 'N/A',
                    }
                };
            }
        }
    }

    return null; // No match found
}

// --- MODIFIED: Handle VIN lookup with enhanced data (No changes needed in this part) ---
async function handleVINLookup(context, vin) {
    try {
        context.log(`VIN lookup for: ${vin}`);
        
        const nhtsa_url = `https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${vin}?format=json`;
        const response = await fetch(nhtsa_url);
        
        if (!response.ok) {
            throw new Error(`NHTSA API error: ${response.status}`);
        }

        const data = await response.json();
        const info = data.Results?.[0];

        if (!info) {
            throw new Error('No vehicle data found');
        }

        const vehicleData = {
            year: info.ModelYear || 'N/A',
            make: info.Make || 'N/A',
            model: info.Model || 'N/A',
            type: info.VehicleType || 'N/A',
            bodyClass: info.BodyClass || 'N/A',
            fuelType: info.FuelTypePrimary || 'N/A',
            engine: {
                model: info.EngineModel || 'N/A',
                displacementL: info.DisplacementL || 'N/A',
                cylinders: info.EngineCylinders || 'N/A',
                configuration: info.EngineConfiguration || 'N/A',
                hp: info.EngineHP || 'N/A',
                manufacturer: info.EngineManufacturer || 'N/A',
                version: info.EngineVersion || 'N/A',
                fuelInjectionType: info.FuelInjectionType || 'N/A',
                turbo: info.Turbo || 'N/A',
                supercharger: info.Supercharger || 'N/A',
                engineBrake: info.EngineBrakeHP || 'N/A',
            }
        };
        
        const vinCode = vin.length >= 8 ? vin[7].toUpperCase() : '';
        const partData = findMatchingPartData(info.Make, info.ModelYear, vinCode);

        context.log(`VIN lookup successful for ${vin}. Part data match: ${!!partData}`);
        
        context.res.status = 200;
        context.res.body = { 
            data: vehicleData,
            componentParts: partData,
            vin: vin,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        context.log.error(`VIN lookup failed for ${vin}:`, error);
        context.res.status = 500;
        context.res.body = { 
            error: 'VIN lookup failed',
            message: error.message,
            vin: vin
        };
    }
}

// Handle credential retrieval requests (No changes here)
async function handleCredentialRequest(context, req) {
    if (req.method !== 'POST') {
        context.res.status = 405;
        context.res.body = { error: 'Method not allowed. Use POST.' };
        return;
    }

    if (!req.body?.vendor) {
        context.res.status = 400;
        context.res.body = { error: 'Vendor is required' };
        return;
    }

    const { vendor } = req.body;
    context.log(`Credential request for vendor: ${vendor}`);

    if (!process.env.KEYVAULT_URL) {
        context.log.warn('KEYVAULT_URL not configured');
        context.res.status = 200;
        context.res.body = { 
            credentials: {},
            vendor: vendor,
            message: 'Key Vault not configured'
        };
        return;
    }

    try {
        const credential = new DefaultAzureCredential();
        const vaultClient = new SecretClient(process.env.KEYVAULT_URL, credential);
        const secretName = `${vendor}-creds`;
        
        try {
            const secret = await vaultClient.getSecret(secretName);
            const credentials = JSON.parse(secret.value);
            
            context.log(`Successfully retrieved credentials for ${vendor}`);
            
            context.res.status = 200;
            context.res.body = { 
                credentials: credentials,
                vendor: vendor,
                retrieved: true,
                timestamp: new Date().toISOString()
            };
            
        } catch (secretError) {
            if (secretError.name === 'RestError' && secretError.statusCode === 404) {
                context.log(`No credentials found for vendor: ${vendor}`);
                context.res.status = 200;
                context.res.body = { 
                    credentials: {},
                    vendor: vendor,
                    retrieved: false,
                    message: `No credentials configured for ${vendor}`
                };
            } else {
                throw secretError;
            }
        }

    } catch (error) {
        context.log.error('Error retrieving credentials:', error);
        context.res.status = 500;
        context.res.body = { 
            error: 'Failed to retrieve credentials',
            message: error.message,
            vendor: vendor
        };
    }
}