Warning: Complete slop. I haven't read a single line of this repo. -Jacob

# Petalwake

*A broom, an island, a good wind.*

Petalwake is a small browser game about flying low and fast over flower meadows, sea cliffs and
open water, and about what the air does behind you. The broom sheds a simulated pair of wake
vortices, and the world answers to them: petals are wound up and carried along, grass is laid
over, spray is torn off the sea, and the flowers you pass are left with fewer petals, the faster
you went by.

The island has people on it. Larkhaven is a harbour town of about a hundred hand-modelled
buildings on the south shore; Cairnwick is a village on the northern cliffs; farms, mills and a
beacon stand out in the meadows. A quarter of the buildings have somewhere high to set down: a
tower gallery, a roof terrace, a lighthouse walk. Land there to deliver the parcel you are
carrying and pick up the next.

**双人联机 / Play with a friend** · [Petalwake](https://petalwake.isonia.hidns.cc/)

Upstream game: <https://petalwake.non.io/v2> (a desktop browser with WebGL2; the first load is about 95 MB).
The first version, from before the towns, is still at <https://petalwake.non.io>.

![Sprinting over the meadow with petals wound into the wake](screenshots/meadow_wake.jpg)

<p>
  <img src="screenshots/island.jpg" width="49%" alt="The island from out at sea">
  <img src="screenshots/sea_spray.jpg" width="49%" alt="Spray torn off the water behind the broom">
  <img src="screenshots/fjord_waterfall.jpg" width="49%" alt="The fjord and its waterfall">
  <img src="screenshots/meadow_track.jpg" width="49%" alt="Three passes at three speeds: the faster the pass, the more petals are gone">
  <img src="screenshots/lighthouse.jpg" width="49%" alt="The lighthouse on its sea stack">
  <img src="screenshots/stone_circle.jpg" width="49%" alt="Standing stones in the meadow">
</p>

![Larkhaven from the sea](screenshots/larkhaven_harbour.jpg)

<p>
  <img src="screenshots/larkhaven_square.jpg" width="49%" alt="The market square in Larkhaven">
  <img src="screenshots/larkhaven_above.jpg" width="49%" alt="The square, the walled orchard and the Crown on its hill">
  <img src="screenshots/landing_approach.jpg" width="49%" alt="Coming in to land on the Star-gazer's Tower, its gallery lit up">
  <img src="screenshots/landing_landed.jpg" width="49%" alt="Landed on the Couriers' Guild, over the market square">
  <img src="screenshots/delivery_beacon.jpg" width="49%" alt="A gold light over the tower the parcel is for">
  <img src="screenshots/kickflip.jpg" width="49%" alt="A kickflip along the quay">
  <img src="screenshots/cairnwick.jpg" width="49%" alt="Cairnwick, the village on the northern cliffs">
  <img src="screenshots/farmstead.jpg" width="49%" alt="A farm and its orchard out in the meadows">
  <img src="screenshots/place_kettle_pools.jpg" width="49%" alt="The Kettle Pools, one of twelve hidden places">
  <img src="screenshots/shore_crabs.jpg" width="49%" alt="Crabs on the south beach">
</p>

## Controls

On a phone, rotate to landscape. Drag the left stick to bank, push up to dive or pull down to climb.
Hold Boost or Brake with your right thumb. Tap Land near a pad, then Take off to leave.
Flip appears after collecting ten wind seeds. Open Menu for the journal, camera, pitch, HUD and sound.

| | |
|---|---|
| <kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd> | dive, climb |
| <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd> | bank |
| <kbd>Shift</kbd> | ride the gust (boost) |
| <kbd>Space</kbd> | ease up (brake) |
| <kbd>Space</kbd> <kbd>Space</kbd> | land, when a landing place lights up near you; <kbd>Space</kbd> again to take off |
| <kbd>Q</kbd> | kickflip, once you have caught ten wind seeds |
| <kbd>J</kbd> | the journal of treasures found |
| Mouse | click the view to steer with it; left button boosts, right button brakes |
| <kbd>C</kbd> | camera: chase, low, far |
| <kbd>I</kbd> | invert pitch |
| <kbd>P</kbd> | hide the HUD |
| <kbd>V</kbd> or click / tap the map | switch between the nearby terrain and the whole island |
| <kbd>H</kbd> | hide or show the flight controls guide (open by default) |
| <kbd>M</kbd> | mute |
| Gamepad | left stick steers, right trigger or A boosts, left trigger or B brakes |

小地图上方为北。白色箭头是你，箭尖指向飞行方向，金色信封是包裹目的地。按 **V** 或轻点地图可查看全岛，再按一次回到附近地形。联机时，沿青色虚线飞向菱形即可找到队友；队友超出附近地图时，边缘箭头仍指向对方。私人房间共享的集合点用粉色旗帜表示。

North is up. The white arrow shows your position and heading, and the gold envelope marks your delivery. Press **V** or tap the map to switch between nearby terrain and the whole island. In co-op, follow the dotted teal line to your friend's diamond. An edge arrow points toward friends beyond the local map. A pink flag marks the shared meeting point in private rooms.

There is no way to fail. A dive rounds itself out and lands with a bounce, walls push you off, and
the wind turns you home if you wander too far out to sea. Glowing wind seeds are scattered along
the island's best lines; catching one tops up the gust.

There is always one parcel to deliver. A gold light stands over the tower it is for, and the
compass points the way: sometimes a hop across town, sometimes a flight to the other end of the
island. Twelve odd places are hidden around the coast and the hills, each with its own plants and
a treasure to find; the journal keeps hints for the ones you have not found. Down on the shore,
the rocks are crusted with barnacles and the crabs run for it when you come by.

## Run it locally

There is no build step: the page loads ES modules straight from `src/`.

```bash
python3 tools/serve.py
```

Then open <http://localhost:6280>. Any static file server works just as well (it has to be served
over HTTP; opening `index.html` from disk will not load the modules).

资源加载完成后，可在首页选择「中文」或「English」，再点击「起飞」。浏览器会记住语言选项，
下次也可在首页切换。

Once loading finishes, choose your language on the title screen, then take off.
Your browser remembers the choice for future visits.

Options in the URL: `?q=low|medium|high` sets the meadow density, `?dpr=1.5` sets the pixel ratio,
`?noscale` turns off the automatic resolution scaling, `?play` skips the title screen and uses the saved
language, or English when visiting for the first time.

It has been developed and checked in Chrome only.

The loading screen counts the decoded bytes of startup assets. HTTP compression and browser caching can reduce the amount transferred. After editing startup assets, run `node tools/startup-manifest.mjs` to refresh their sizes.

Phones load a separate set of baked terrain, town meshes and materials from `assets/phone/`.
After changing their original assets, run `python tools/bake-phone.py` (NumPy and Pillow)
to regenerate those files and `src/core/phone-assets.js`. Normal local runs and Pages builds use the baked files directly.

### 本地双人原型 / Local two-player prototype

[Petalwake 双人联机路线图 / Multiplayer roadmap](ROADMAP.md)

运行 `npm ci` 安装开发依赖。用两个终端分别启动游戏和本地 WebSocket 中继。
Run `npm ci` to install the development dependencies. Start the game and relay in separate terminals.

```bash
npm start
npm run duo:local
```

在同一台电脑的两个浏览器中打开 `http://127.0.0.1:6280/?duo`，选择语言并点击「起飞」。
第二个浏览器起飞后，双方可以看到彼此的飞行和降落。关闭页面会释放一个席位。
单人测试直接打开 `http://127.0.0.1:6280/`。

Open `http://127.0.0.1:6280/?duo` in two browsers on the same computer, choose a language and
take off in both. Both players can see each other fly and land. Closing a page frees its seat.
For solo play, open `http://127.0.0.1:6280/`.

### 本地私人房间 / Local private rooms

在两个终端分别运行 `npm start` 和 `npm run rooms:local`。在本机浏览器打开
`http://127.0.0.1:6280/?room`，选择语言并点击「创建私人房间」。复制邀请链接到第二个浏览器，
选择「加入私人房间」。房间最多两人，短暂断线时会为原玩家保留席位 90 秒。刷新后用同一标签页
再次点击加入即可尝试恢复席位。点击「离开房间」可以主动释放席位并继续单人飞行。
房间面板按飞行朝向显示好友的方向和距离。点击「标记此处」可把当前位置设为集合点，
房间里两人都能看到。任一玩家都可以更新或清除集合点，每个房间同时保留一个。
桌面已锁定鼠标指针时，可以按 Esc 后操作房间面板。

Run `npm start` and `npm run rooms:local` in separate terminals. In one browser on this computer,
open `http://127.0.0.1:6280/?room`, choose a language and select **Create private room**.
Copy the invitation link into a second browser and select **Join private room**. The room has two
seats and holds a disconnected player's seat for 90 seconds. After refreshing, join again in the same
tab to try to recover the seat. **Leave room** releases your seat and keeps you flying solo.
The room panel shows your friend's direction relative to your heading and their distance.
Select **Mark here** to share your current location as a meeting point. Either player can replace
or clear it. Each room holds one point. Press Esc to release pointer lock before using the panel.

The room service runs in Wrangler's local emulator at `127.0.0.1:6282`. Its configuration is
in `server/wrangler.local.jsonc`. Update the world version in `src/net/duo-protocol.mjs` when a map
or collision-data change makes room clients incompatible.

### 局域网联机预览 / LAN room preview

运行 `npm run rooms:preview`，可在本机通过 `http://127.0.0.1:6283/?room` 试玩构建后的版本。
要在同一 Wi-Fi 的设备之间试玩，用这台电脑的 Wi-Fi 私有 IPv4 地址启动预览。例如，电脑地址为
`192.168.1.20` 时，运行 `npm run rooms:preview -- --lan 192.168.1.20`。在创建者设备打开
`http://192.168.1.20:6283/?room`，再把邀请链接发给同一局域网内的另一台设备。链接需要保留
电脑的局域网地址。若浏览器在 HTTP 下无法调用剪贴板，页面会显示可手动复制的链接。
去掉 `?room` 即可单人飞行。

Run `npm run rooms:preview` to test the built game on this computer at `http://127.0.0.1:6283/?room`.
To preview across devices on the same Wi-Fi, run `npm run rooms:preview -- --lan 192.168.1.20`,
using this computer's private Wi-Fi IPv4 address in place of the example. Open that same address
with port `6283` and `?room` to create the invitation. If clipboard access is unavailable over HTTP,
the game displays a link to copy manually. Open the page without `?room` for solo play.

## 发布到 Cloudflare Pages

房间服务使用独立 Worker 和一个 SQLite Durable Object 类。先从项目目录发布服务，再把 Wrangler 输出的 HTTPS 服务地址设置为环境变量 `PETALWAKE_ROOMS_API`。该值只包含协议和主机名。

```powershell
npx wrangler@4.168.0 deploy --config server/wrangler.production.jsonc
$env:PETALWAKE_ROOMS_API = 'https://petalwake-rooms.h3623433050.workers.dev'
npm run build:pages
npx wrangler@4.168.0 pages deploy dist --project-name isonia-petalwake --branch main
```

构建会把房间服务地址写入首页，同时压缩地形和港口模型。不设置 `PETALWAKE_ROOMS_API` 时构建单人版。生产 Worker 的 `ROOM_ORIGINS` 列出可建房和连接的游戏域名。玩家在首页选择语言后，可直接起飞，或创建私人房间并把邀请链接发给好友。

## How it works

Everything is vanilla JavaScript on [three.js](https://threejs.org) r187 (WebGL2), with custom
shaders for nearly all of it.

- **The wake** ([src/fx/vortex.js](src/fx/vortex.js)). A ring of 256 cross-sections is laid down
  behind the broom, each holding a counter-rotating pair of vortex cores. The cores drive each
  other and their mirror images under the ground, so the pair sinks and then runs apart along the
  deck; they fatten and weaken with age, drift on the wind, and are shed unsteadily so no two
  stretches are alike. The ring starts tight at the broom and opens up behind it.
- **What the wake does.** Particles (petals, leaves, spray, grit) sample the vortices on the CPU
  ([src/fx/particles.js](src/fx/particles.js), [src/fx/windfx.js](src/fx/windfx.js)). The same
  trail is drawn as a ribbon into two top-down maps: a scrolling field that grass, flowers, trees
  and water read to lean, thrash and foam ([src/fx/wake.js](src/fx/wake.js)), and an island-wide
  map of how many petals each spot has lost ([src/fx/strip.js](src/fx/strip.js)).
- **The meadow** ([src/world/meadow.js](src/world/meadow.js)). Grass and flowers are placed on the
  GPU around the camera. Flowers form one continuous field that thins by rank with distance, and
  drop their petals one at a time as the map above fills in.
- **The island** ([src/world/terrain.js](src/world/terrain.js),
  [tools/terrain/bake.py](tools/terrain/bake.py)). A 6 km square heightfield, 4096 samples a side,
  baked offline: stratified sea cliffs, a fjord, droplet erosion, a river and its waterfall, flower
  drifts, and the light and shadow maps. It is drawn as a CDLOD quadtree with stochastic texture
  sampling to hide tiling.
- **Sea, river, sky** ([src/world/water.js](src/world/water.js),
  [src/world/river.js](src/world/river.js), [src/world/clouds.js](src/world/clouds.js)). Gerstner
  swell with shore surf and reflections; ray-marched clouds baked into a sky texture at load.
- **The towns** ([src/world/town.js](src/world/town.js), [tools/town](tools/town)). Every building
  is a short Python script that models it in Blender with a small kit of parts (walls with real
  openings, stepped-course roofs, galleries, chimneys, signs): see
  [tools/town/README.md](tools/town/README.md). A layout script seats them along hand-drawn
  streets, the terrain is cut and filled to suit (the quay, the harbour basin, the moles), and the
  lot is packed into quantised chunks with three levels of detail, a baked sun shadow map per
  town, and a height grid for collisions.
- **Errands** ([src/game](src/game)). Landing places, the approach and the dismount, deliveries,
  and the kickflip.
- **Hidden places and shore life** ([src/world/places.js](src/world/places.js),
  [src/world/shore.js](src/world/shore.js)). Twelve dressed sites with a treasure each; barnacles,
  weed and crabs along the coast.
- **Flight and camera** ([src/player/flight.js](src/player/flight.js),
  [src/player/camera.js](src/player/camera.js)). An arcade model tuned for skimming; the chase
  camera closes in when you slow down and pulls back when you sprint.
- **Frame** ([src/core/pipeline.js](src/core/pipeline.js)). HDR with MSAA, camera motion blur with
  the rider and particles drawn sharp on top, bloom, god rays, a light lens pass and tonemapping.
- **Sound** ([src/audio/audio.js](src/audio/audio.js)). Synthesised in the browser; no audio files.

## Layout

```
index.html          the page, the title screen and the HUD
src/                the game
  core/             shared uniforms, the frame pipeline
  world/            terrain, meadow, water, river, sky, clouds, props, seeds, towns, places, shore
  player/           flight model, camera, input, the rider
  game/             landing, deliveries, the kickflip
  ui/               the journal
  fx/               wake vortices, wake maps, particles, wind effects
  shaders/          GLSL shared by every material
  audio/            procedural sound
assets/             what the game loads: baked terrain, models, textures
vendor/three/       three.js r187, copied unmodified from the npm package
tools/
  serve.py          dev server (no caching, optional frame capture)
  terrain/bake.py   builds everything in assets/terrain
  town/             the building kit, one script per building, layout, terrain fitting, packing
  shore/            builds the little kit of shells, weed, boulders and crabs
  places/           lays out the hidden places
  gen/              concept art, models and materials from fal and Meshy
  blender/          turns generated meshes into game assets
screenshots/
```

## Rebuilding the island

The world is defined in `tools/terrain/bake.py`; change it there, not in the game.

```bash
python3 -m venv tools/.venv
tools/.venv/bin/pip install -r tools/requirements.txt
tools/.venv/bin/python tools/terrain/bake.py 4096 --keep-props
```

A bake takes a little over a minute. `--keep-props` keeps trees, stones and boulders where they
are; leave it off to scatter them afresh.

## Rebuilding the towns

Buildings and street furniture are modelled by the scripts in `tools/town/buildings` and
`tools/town/props`, run inside Blender (5.2):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/town/make.py -- h_inn --render --blend
```

That writes the mesh the game uses to `art/town/build`, a preview picture and a `.blend` file to
open. `tools/town/layout.py` says where everything stands. After changing either:

```bash
tools/town/build.sh
```

plans the lots, fits the ground and packs `assets/town`. `MODELS=1 tools/town/build.sh` runs every
building script through Blender first (a few minutes), which a fresh clone needs once since
`art/` is not in the repository. Fitting the ground always starts from the untouched island bake,
kept in `art/terrain_base`; on a fresh clone, bake the island first (above) so that the copy it
takes is a clean one.

## Regenerating the art

The rider, the trees and stones, and the pieces of the hidden places were generated, not modelled by hand: concept images from fal
(`nano-banana-pro`), meshes from Meshy (`meshy-7.1`, image to 3D), ground and rock materials from
fal (`patina`), then cleaned up, weighted for wind and exported with the Blender scripts. The
scripts in `tools/gen` read `FAL_KEY` and `MESHY_API_KEY` from the environment. Their raw output
goes to `art/`, which is not in this repository (it is about 250 MB); the processed results in
`assets/` are.

## License and credits

Petalwake is released under the MIT License: see [LICENSE](LICENSE).

- [three.js](https://threejs.org) r187, MIT. See [vendor/three/LICENSE](vendor/three/LICENSE).
  It bundles the meshoptimizer decoder (MIT, Arseny Kapoulkine).
- Fraunces and Karla, loaded from Google Fonts, SIL Open Font License.
- Models and materials generated with [Meshy](https://www.meshy.ai) and [fal](https://fal.ai).

## How it was made

Petalwake was built in a day with [Claude Code](https://claude.com/claude-code) (Claude Fable 5.2)
from a short brief and a reference clip for the mood, then tuned over a few rounds of play-testing
notes. The towns, the deliveries, the hidden places and the shore life were added the next day,
with the buildings modelled by a handful of helper agents working two at a time. The code, the
shaders, the terrain bake and the asset pipeline were written by the model; the art was generated
with the services credited above, apart from the buildings, which are modelled in code.
