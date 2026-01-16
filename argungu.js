ui.root.clear();

// =======================================
// 1️⃣ STUDY AREA
// =======================================
var gadm = ee.FeatureCollection("FAO/GAUL/2015/level2");
var studyArea = gadm
  .filter(ee.Filter.eq('ADM1_NAME', 'Kebbi'))
  .filter(ee.Filter.eq('ADM2_NAME', 'Argungu'))
  .geometry();

// =======================================
// 2️⃣ SPECKLE FILTER FUNCTION
// =======================================
function reduceSpeckleNoise(img) {
  return img.focalMedian(100, 'square', 'meters')
            .copyProperties(img, img.propertyNames());
}

// =======================================
// 3️⃣ FLOOD PROCESS FUNCTION
// =======================================
function floodProcess(year) {
  var start = ee.Date.fromYMD(year,1,1);
  var end   = ee.Date.fromYMD(year,12,31);

  var before = ee.ImageCollection('COPERNICUS/S1_GRD')
    .filterBounds(studyArea)
    .filterDate(start, end)
    .filter(ee.Filter.calendarRange(8,9,'month'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation','VV'))
    .filter(ee.Filter.eq('instrumentMode','IW'))
    .select('VV')
    .map(reduceSpeckleNoise)
    .min();

  var after = ee.ImageCollection('COPERNICUS/S1_GRD')
    .filterBounds(studyArea)
    .filterDate(start, end)
    .filter(ee.Filter.calendarRange(10,11,'month'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation','VV'))
    .filter(ee.Filter.eq('instrumentMode','IW'))
    .select('VV')
    .map(reduceSpeckleNoise)
    .min();

  var change = before.subtract(after).rename('FloodChange');

  // Classify flood into Low and High
  var lowFlood = change.gt(5).and(change.lte(7)).selfMask();
  var highFlood = change.gt(7).selfMask();
  var flood = change.gt(5).selfMask();

  // Calculate estimated flooded area (km²)
  var floodAreaImage = flood.multiply(ee.Image.pixelArea()).divide(1e6);
  var totalFloodArea = floodAreaImage.reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: studyArea,
    scale: 100,
    maxPixels: 1e13
  }).values().get(0);

  return {
    before: before,
    after: after,
    change: change,
    lowFlood: lowFlood,
    highFlood: highFlood,
    flood: flood,
    totalArea: totalFloodArea
  };
}

// =======================================
// 4️⃣ FLOOD DATA FOR YEARS
// =======================================
var floods = {
  '2022': floodProcess(2022),
  '2024': floodProcess(2024)
};

// =======================================
// 5️⃣ MAIN MAP
// =======================================
var map = ui.Map();
map.centerObject(studyArea, 10);
map.setControlVisibility({all:true});

// =======================================
// 6️⃣ LEFT PANEL — HISTOGRAM + ESTIMATED AREA + LEGEND
// =======================================
var histPanel = ui.Panel({style: {width:'250px', padding:'10px'}});

function updateLeftPanel(floodData, year) {
  histPanel.clear();

  // Histogram
  histPanel.add(ui.Label('Flood Change Histogram (' + year + ')', {fontWeight:'bold'}));
  var histChart = ui.Chart.image.histogram(floodData.change, studyArea, 30)
    .setOptions({
      hAxis:{title:'Backscatter Change'}, 
      vAxis:{title:'Pixel Count'}, 
      legend:'none'
    });
  histPanel.add(histChart);

  // Total Flooded Area
  histPanel.add(ui.Label('Total Flooded Area:', {color:'black', fontWeight:'bold', margin:'10px 0 0 0'}));
  histPanel.add(ui.Label(
    floodData.totalArea ? ee.Number(floodData.totalArea).round().getInfo() + ' km²' : '0 km²',
    {color:'#00008B', fontWeight:'bold', margin:'2px 0 10px 0'}
  ));

  // Flood Map Legend
  histPanel.add(ui.Label('Flood Map Legend', {fontWeight:'bold', margin:'10px 0 0 0'}));

  // Non-flooded
  var nonFloodedRow = ui.Panel({layout: ui.Panel.Layout.flow('horizontal', false), style:{margin:'5px 0 0 0'}});
  nonFloodedRow.add(ui.Label('', {backgroundColor:'#F0F0F0', border:'1px solid black', padding:'8px', margin:'0 5px 0 0'}));
  nonFloodedRow.add(ui.Label('Non-flooded', {margin:'0 0 0 5px'}));
  histPanel.add(nonFloodedRow);

  // Low-flooded
  var lowFloodRow = ui.Panel({layout: ui.Panel.Layout.flow('horizontal', false), style:{margin:'2px 0 0 0'}});
  lowFloodRow.add(ui.Label('', {backgroundColor:'#ADD8EF', padding:'8px', margin:'0 5px 0 0'}));
  lowFloodRow.add(ui.Label('Flooded (Low)', {margin:'0 0 0 5px'}));
  histPanel.add(lowFloodRow);

  // High-flooded
  var highFloodRow = ui.Panel({layout: ui.Panel.Layout.flow('horizontal', false), style:{margin:'2px 0 0 0'}});
  highFloodRow.add(ui.Label('', {backgroundColor:'#00008B', padding:'8px', margin:'0 5px 0 0'}));
  highFloodRow.add(ui.Label('Flooded (High)', {margin:'0 0 0 5px'}));
  histPanel.add(highFloodRow);

  // Flooded Areas
  var floodedRow = ui.Panel({layout: ui.Panel.Layout.flow('horizontal', false), style:{margin:'2px 0 0 0'}});
  floodedRow.add(ui.Label('', {backgroundColor:'#5E5EFF', padding:'8px', margin:'0 5px 0 0'}));
  floodedRow.add(ui.Label('Flooded Areas', {margin:'0 0 0 5px'}));
  histPanel.add(floodedRow);
}

// =======================================
// 7️⃣ RIGHT PANEL — DESCRIPTION + LAYERS + CLICK INFO
// =======================================
var infoLabel = ui.Label('📍 Click on the map to view flood info', {margin:'5px 0 0 0'});
var layerControls = ui.Panel({style:{padding:'10px'}});

function updateRightPanel(floodData) {
  layerControls.clear();

  // Create a classified image for Flood Magnitude
  var floodMagnitude = floodData.change.expression(
    "(b('FloodChange') <= 5) ? 0" +      // Non-flooded
    ": (b('FloodChange') <= 7) ? 1" +    // Low-flooded
    ": 2"                                // High-flooded
  ).rename('FloodMagnitude');

  var layers = {
    'Boundary': ui.Map.Layer(studyArea, {color:'green'}, 'Boundary', true),
    'Before Flood': ui.Map.Layer(floodData.before.clip(studyArea), {min:-25,max:0}, 'Before Flood', true),
    'After Flood': ui.Map.Layer(floodData.after.clip(studyArea), {min:-25,max:0}, 'After Flood', true),
    'Flood Change Magnitude': ui.Map.Layer(
        floodMagnitude.clip(studyArea),
        {min:0, max:2, palette:['#F0F0F0','#ADD8EF','#00008B']},
        'Flood Change Magnitude',
        true
    ),
    'Flooded Areas': ui.Map.Layer(floodData.flood.clip(studyArea), {palette:['#5E5EFF']}, 'Flooded Areas', true)
  };

  Object.keys(layers).forEach(function(key){
    map.layers().add(layers[key]);
    var cb = ui.Checkbox({label:key, value:layers[key].getShown()});
    cb.onChange(function(v){ layers[key].setShown(v); });
    layerControls.add(cb);
  });

  layerControls.add(ui.Label('Flood Info', {fontWeight:'bold', margin:'10px 0 0 0'}));
  layerControls.add(infoLabel);
}

// =======================================
// 8️⃣ MAP CLICK FUNCTION
// =======================================
var currentFlood;
function clickInfo(coords, floodData) {
  var pt = ee.Geometry.Point([coords.lon, coords.lat]);
  floodData.change.reduceRegion({
    reducer: ee.Reducer.mean(),
    geometry: pt.buffer(100),
    scale: 100
  }).evaluate(function(r){
    var val = r.FloodChange || 0;
    infoLabel.setValue('📍 Backscatter Change: ' + val.toFixed(2) + '\nLikely Flooded: ' + (val > 5 ? 'Yes' : 'No'));
  });
}
map.onClick(function(coords){ clickInfo(coords, currentFlood); });

// =======================================
// 9️⃣ YEAR SELECTION DROPDOWN
// =======================================
var yearSelect = ui.Select({
  items: ['2022','2024'],
  value: '2022',
  style: {fontWeight:'bold', fontSize:'14px', height:'30px'},
  onChange: function(year) {
    currentFlood = floods[year];
    map.layers().reset();
    updateLeftPanel(currentFlood, year);
    updateRightPanel(currentFlood);
  }
});

// Right panel container with title/subtext
var rightPanel = ui.Panel([
  ui.Label('Comparative Assessment of Flooded Areas in Argungu LGA, Kebbi State (2022 vs 2024) Using Sentinel-1 SAR Imagery', {fontWeight:'bold', fontSize:'15px'}),
  ui.Label('This interactive map presents an analysis using Sentinel-1 SAR imagery to detect areas impacted by flooding, classifying them into non-flooded, low-flooded, and high-flooded areas. Users can naturally observe the total flooded areas for each year.\nWhile OSM data is unavailable for this region, the basemap allows users to identify locations and contextualize which areas were affected by flooding. To check the flood change magnitude, uncheck the flooded areas box', {margin:'5px 0 10px 0'}),
  ui.Label('Select Year:', {fontWeight:'bold', margin:'10px 0 0 0'}),
  yearSelect,
  layerControls
], null, {width:'340px', padding:'10px'});

// =======================================
// 10️⃣ FINAL LAYOUT — HORIZONTAL FLOW
// =======================================
var mainPanel = ui.Panel({
  widgets: [histPanel, map, rightPanel],
  layout: ui.Panel.Layout.flow('horizontal'),
  style: {stretch:'both'}
});
ui.root.add(mainPanel);

// =======================================
// 11️⃣ INITIALIZE
// =======================================
currentFlood = floods['2022'];
updateLeftPanel(currentFlood, '2022');
updateRightPanel(currentFlood);

// Add Google Satellite Base Layer for context
var satelliteLayer = ui.Map.Layer(
  ee.Image().paint(studyArea, 0, 2),
  {}, 
  'Satellite Base', 
  true
);
map.layers().insert(0, satelliteLayer);
map.setOptions('SATELLITE');

