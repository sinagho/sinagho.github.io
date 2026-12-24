# sinagho.github.io

My personal page: plain HTML, CSS and JavaScript, with no build step. To preview it, run `python3 -m http.server` in this folder and open http://localhost:8000 (the 3D scenes do not load from a double-clicked file). A push to the default branch publishes it.

| To change | Edit |
| --- | --- |
| Text, research interests, news, papers, path | `index.html` (each section has a comment header) |
| Colours and fonts | the first lines of `css/style.css` |
| Photos | `img/sina.jpg` (top) and `img/sina2.jpg` (contact), square, 640 px or larger |
| Moving background of the first screen | `js/field.js` (`HOLD` is how many seconds each scene stays; the wearable signals are listed in `#signals` in `index.html`) |
| The line that is typed under your name | `js/tagline.js` (`LINES`, one entry per background scene) |
| Research topics and their texts | `index.html` (one `.topic` button and one `.say` block per topic) |
| Moving logos on the topic cards | `img/logo-*` (short films, `.webp` is the still picture); their 3D scenes are in `tools/logos.html`, open it as `tools/logos.html?agents`; the switching between topics is in `js/topics.js` |
| Other interests | `index.html` (one line each in the list `#others`) |
| 3D scenes (street, robot, driving, social, school day) | `js/worlds.js`: people have goals `go: [[x, z, wait], ...]` in metres and avoid each other (`js/crowd.js`), cars follow lists of `[second, x, z]` |
| Basketball | `js/sport.js`: `PLAYS` holds the runs, `BALL` says who dribbles, passes and shoots |
| People, robot, forecasts, lidar, ground textures | `js/kit.js` |
| Wearable model, watch, timeline | `js/wear.js` (`CHANNELS` lists the sensors, `DAY.asks` in `js/worlds.js` lists the questions) |
| Tools | `index.html` (one `<li>` per tool) |

**Add a paper.** Put a figure in `img/`, copy one `<article class="paper">` block in `index.html`, and change the text and links.

**Add news.** Copy one `<li>` line to the top of the news list.

**Add a CV.** Save it as `files/cv.pdf` and uncomment the CV line in the about section.

**See one moment of a scene.** In the browser console, `stage.still("driving", 8)` draws second 8.

**Credits.** 3D models from [Poly Pizza](https://poly.pizza): people, dog, cars, tree and street furniture by [Quaternius](https://poly.pizza/u/Quaternius), buildings by [Kenney](https://kenney.nl). All are CC0, except [Suit](https://poly.pizza/m/sOUciDsoVV) by Quaternius (`models/suit.glb`, CC BY 3.0). Unused animations were removed and the page recolours the models. [three.js](https://threejs.org) (MIT) is in `js/lib/`.
