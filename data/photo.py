"""Package the unmodified NAIP JPEG for use from file://."""

from base64 import b64encode
from pathlib import Path
import subprocess

url = (
    "https://gis.wildlife.ca.gov/images/rest/services/Base_Remote_Sensing/"
    "NAIP_2022/ImageServer/exportImage?bbox=-13602931,4495833,-13596531,4502233"
    "&bboxSR=3857&imageSR=3857&size=4096,4096&format=jpg&compressionQuality=89&f=image&bandIds=0,1,2"
)
raw = subprocess.check_output(["curl", "-fsSL", "--retry", "2", url])
if raw[:2] != b"\xff\xd8":
    raise ValueError("Expected the CDFW service to return a JPEG")
Path("data/aerial.js").write_text(
    "// USDA NAIP 2022 via California Dept. of Fish and Wildlife, CC BY. See data/README.md\n"
    'const campusPhoto=new Image()\ncampusPhoto.src="data:image/jpeg;base64,'
    + b64encode(raw).decode("ascii")
    + '"\n'
)
