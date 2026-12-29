export type Titik = { n: string; a: string; lat: number; lng: number; tlat?: number; tlng?: number; at?: number };

// Jarak garis lurus (km) berurutan dari titik pertama sampai terakhir.
export function jarakKm(p: Titik[]) {
  const r = Math.PI / 180;
  return p.slice(1).reduce((s, b, i) => {
    const a = p[i];
    const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return s + 12742 * Math.asin(Math.sqrt(h));
  }, 0);
}

export type Jalur = { garis: [number, number][]; km: number[] };

// Rute mengikuti jalan (OSRM, data OpenStreetMap). km[i] = jarak dari titik i ke titik i+1.
export async function cariJalur(p: Titik[], signal?: AbortSignal): Promise<Jalur> {
  const url = `https://router.project-osrm.org/route/v1/driving/${p.map((t) => `${t.lng},${t.lat}`).join(";")}?overview=full&geometries=geojson`;
  const data = await (await fetch(url, { signal })).json();
  const r = data.routes?.[0];
  if (data.code !== "Ok" || !r) throw new Error("Rute jalan tidak tersedia");
  return { garis: r.geometry.coordinates.map(([lng, lat]: number[]) => [lat, lng]), km: r.legs.map((l: any) => l.distance / 1000) };
}

export function petaHtml(titik: Titik[], rute: boolean, warna: string, garis: [number, number][] = [], label: string[] = []) {
  const data = JSON.stringify(titik).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css"><script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>
<style>html,body,#m{height:100%;margin:0;font-family:sans-serif}.no{background:${warna};color:#fff;border:2px solid #fff;border-radius:50%;text-align:center;font:700 12px/22px sans-serif;box-shadow:0 2px 6px #0005}.go{display:inline-block;margin-top:8px;padding:8px 12px;border-radius:999px;background:${warna};color:#fff!important;text-decoration:none;font-weight:700}</style></head><body><div id="m"></div><script>
var d=${data},rute=${rute},g=${JSON.stringify(garis)},lb=${JSON.stringify(label)},m=L.map('m',{preferCanvas:true,zoomControl:false,maxZoom:19}).setView([-7.55,110.6],9);
// Peta dasar OpenFreeMap: tanpa API key. Kalau gagal dimuat, pin tetap tampil.
try{L.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty'}).addTo(m);
m.attributionControl.addAttribution('OpenFreeMap © OpenMapTiles, data © OpenStreetMap')}catch(x){m.attributionControl.addAttribution('Peta dasar gagal dimuat')}
function e(s){var x=document.createElement('div');x.textContent=s;return x.innerHTML}
var cl=L.markerClusterGroup?L.markerClusterGroup({maxClusterRadius:45,showCoverageOnHover:false}).addTo(m):m;
var pts=d.map(function(t,i){var ll=[t.lat,t.lng];
var k=rute?L.marker(ll,{icon:L.divIcon({className:'no',html:String(i+1),iconSize:[26,26]})}):L.circleMarker(ll,{radius:8,color:'#fff',weight:2,fillColor:'${warna}',fillOpacity:1});
var u='https://www.google.com/maps/dir/?api=1&destination='+(t.tlat||t.lat)+','+(t.tlng||t.lng);
k.bindPopup('<b>'+e(t.n)+'</b><br>'+e(t.a)+'<br>'+(lb[i]?'<b>'+e(lb[i])+'</b> dari toko sebelumnya<br>':'')+'<a class="go" target="_blank" href="'+u+'">Buka di Google Maps</a>').addTo(cl);if(lb[i])k.bindTooltip(e(lb[i]),{permanent:true,direction:'top',offset:[0,-12]});return ll});
if(g.length)L.polyline(g,{color:'${warna}',weight:5,opacity:.8}).addTo(m);
if(pts.length)m.fitBounds(pts.concat(g),{padding:[40,40],maxZoom:16});
</script></body></html>`;
}
