"""Convert OpenStreetMap Overpass JSON to compact local coordinates (metres)."""
import json
import sys
import re

# In the Main Quad, positive X goes towards Hoover and -Y up Palm Drive.
def project(pt):
    east = (pt['lon'] + 122.17095) * 88520 - 61
    south = (37.4269 - pt['lat']) * 111000 + 65
    return [round(east*.966 + south*.2588, 1), round(south*.966 - east*.2588, 1)]

def line(points):
    coords = []
    for pt in points:
        pair = project(pt)
        if coords[-2:] != pair:
            coords.extend(pair)
    return coords

def inside(x, y):
    return -1650 < x < 1810 and -1830 < y < 1470

def polygon(coords):
    return coords[:-2] if coords[:2] == coords[-2:] else coords

def number(value):
    n = re.match(r'[\d.]+', value)
    return float(n[0]) if n else 0

buildings, roads, fields, trees, fountains = [], [], [], [], []
for file in sys.argv[1:]:
    for obj in json.load(open(file))['elements']:
        tags = obj.get('tags', {})
        name = tags.get('name','')
        if obj['type'] == 'node':
            pt = project(obj)
            if inside(*pt):
                (trees if tags.get('natural')=='tree' else fountains).append(pt)
            continue
        if obj['type'] == 'relation':
            if obj['id']==35820: # modeled arcades and open gateways
                continue
            parts = obj['members']
            outer = [line(m['geometry']) for m in parts if m['role']=='outer' and 'geometry' in m]
            holes = [polygon(line(m['geometry'])) for m in parts if m['role']=='inner' and 'geometry' in m]
        else:
            outer = [line(obj['geometry'])]
            holes = []
        for coords in outer:
            if len(coords)<4 or not any(inside(x,y) for x,y in zip(coords[::2],coords[1::2])):
                continue
            area = polygon(coords)
            if 'building' in tags:
                if len(area)<6 or tags['building'] in ('roof','no','carport') or tags.get('location')=='underground' or obj['id'] in (232805688,18564360):
                    continue
                height = number(tags.get('height','')) or 3.6*number(tags.get('building:levels',''))
                buildings.append([name,round(height,1),area,holes])
            elif 'highway' in tags and tags.get('area')!='yes':
                if tags.get('tunnel')=='yes': continue
                kind = tags['highway']
                width = {'footway':3,'path':3,'steps':3,'pedestrian':7,'cycleway':5,'service':6,
                         'residential':9,'tertiary':11,'primary':14,'secondary':12}.get(kind,7)
                roads.append([name,width,coords])
            elif len(area)>=6:
                kind = tags.get('leisure') or tags.get('natural') or tags.get('landuse')
                if tags.get('amenity')=='parking': kind = 'parking'
                if tags.get('area')=='yes' and 'highway' in tags: kind='plaza'
                if obj['id']==1357657104: kind='water'
                if kind in ('park','plaza','pitch','grass','water','wood','scrub','garden','parking','swimming_pool','golf_course','track'):
                    fields.append([kind,area])
out=dict(buildings=buildings,roads=roads,fields=fields,trees=trees,fountains=fountains)
print({k:len(v) for k,v in out.items()},file=sys.stderr)
print('// © OpenStreetMap contributors, ODbL 1.0. See data/README.md')
print('const MapData = '+json.dumps(out,separators=(',',':')))
