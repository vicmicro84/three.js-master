# Three.js for ChatGPT

A small Three.js scene viewer paired with an OpenAPI action. A custom GPT can turn a user's description into a scene made from validated primitive geometry, then return a URL to view and orbit it.

> ChatGPT's former plugin platform is retired. This project is designed for **GPT Actions**: import the OpenAPI document into a custom GPT after deploying this server.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
API_KEY="replace-with-a-long-random-secret" PUBLIC_BASE_URL="http://localhost:3000" npm start
```

Open <http://localhost:3000> for the sample scene. `POST /api/scenes` requires the bearer API key; `GET /api/scenes/{id}` is public so the viewer can load a shared scene.

## Connect a custom GPT

1. Deploy this app to a public HTTPS host. Set `API_KEY` to a strong secret and `PUBLIC_BASE_URL` to the app's public origin (for example, `https://three-scenes.example.com`).
2. In the GPT editor, add an Action and import [`openapi.yaml`](./openapi.yaml). Replace `https://YOUR_PUBLIC_HOST` with the deployed origin.
3. Configure the Action's authentication as **API Key**, **Bearer**, using the same `API_KEY` value.
4. In the GPT instructions, tell it to use `createThreeJsScene` for requests to create 3D scenes, and to share the returned `viewerUrl`.

Example action request:

```json
{
  "title": "A tiny solar system",
  "background": "#101522",
  "objects": [
    { "type": "sphere", "color": "#ffcc55", "radius": 1, "position": { "x": 0, "y": 0, "z": 0 } },
    { "type": "sphere", "color": "#6aa8ff", "radius": 0.35, "position": { "x": 2.5, "y": 0, "z": 0 } }
  ]
}
```

Supported primitives: `box`, `sphere`, `cone`, `cylinder`, and `torus`. Coordinates are limited and scene object count is capped to keep requests manageable. User-provided JavaScript is never executed.

## Limitations

Scenes are held in server memory and are lost when the process restarts; this is a starter implementation, not durable storage. For production, use a persistent store, add rate limiting and operational monitoring, and serve the frontend/API over HTTPS. Three.js is loaded from jsDelivr in the browser, so the viewer needs network access.
