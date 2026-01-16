# Comparative Flood Mapping in Argungu LGA (2022 & 2024)
**Using Sentinel-1 SAR Imagery and Google Earth Engine**

📌 **Overview**
This project presents an interactive flood mapping and change analysis application for Argungu Local Government Area, Kebbi State, Nigeria, developed using the Google Earth Engine (GEE) JavaScript API.
The application leverages Sentinel-1 Synthetic Aperture Radar (SAR) data to detect and compare flooded areas between 2022 and 2024, overcoming cloud-cover limitations common in optical imagery. The tool enables users to visually explore flood extent, flood intensity, temporal changes, and estimated flooded area through an interactive map interface.

🎯 **Objectives**

- Detect flooded areas using Sentinel-1 VV backscatter changes
- Classify flooding into non-flooded, low-flooded, and high-flooded zones
- Compare flood impacts between 2022 and 2024
- Estimate total flooded area (km²) for each year
- Provide an interactive, user-friendly dashboard for spatial exploration

🗺️ **Study Area**

Location: Argungu LGA, Kebbi State, Nigeria
Boundary Source: FAO GAUL 2015 (Level 2)

🛰️ **Data Used**
Sentinel-1 SAR (COPERNICUS/S1_GRD)
Polarization: VV

⚙️ **Methodology**

Sentinel-1 SAR imagery was processed using speckle noise reduction, seasonal minimum backscatter compositing for pre- and post-flood periods, and backscatter difference analysis to detect flood extent, which was classified into non-flooded, low-flooded, and high-flooded zones based on threshold values, with total flooded area estimated through pixel-based area calculations.

🖥️ How to Run the Application

Open the Google Earth Engine Code Editor:
👉 https://code.earthengine.google.com/

Create a new script and paste the contents of flood_mapping_argungu.js

Click Run

⚠️ Note: A Google Earth Engine account is required.

📊 **Outputs**

- Flood extent maps (per year)
- Flood magnitude classification
- Estimated flooded area (km²)
- Interactive visual analytics dashboard

🚀 **Applications**

- Flood risk assessment
- Disaster response planning
- Climate impact analysis
- Local and regional environmental monitoring

👤 Author

Anuoluwapo Kuye
Geospatial Analyst | GIS & Environmental Mapping
📍 Nigeria
