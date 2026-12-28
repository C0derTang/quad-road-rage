The game includes a minified, browser-ready subset of Three.js 0.188.0 under its [MIT license](three-LICENSE.txt). The bundle exposes a single global, `THREE`, so the game can run directly from disk.

To regenerate it in a temporary directory with the `three@0.188.0` and `esbuild` packages installed, save the following as `engine.js` and run `./node_modules/.bin/esbuild engine.js --bundle --format=iife --global-name=THREE --minify --outfile=three.js`. Copy the output and the upstream license into this directory.

```js
export {Color,Vector2,Vector3,Quaternion,Matrix4, Object3D, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, PlaneGeometry, DodecahedronGeometry, BufferGeometry, Float32BufferAttribute, Mesh, InstancedMesh, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, Scene, HemisphereLight,DirectionalLight, PerspectiveCamera,Fog,WebGLRenderer,DoubleSide,PCFShadowMap,DynamicDrawUsage,ShapeUtils,SRGBColorSpace, RepeatWrapping} from 'three'
```
