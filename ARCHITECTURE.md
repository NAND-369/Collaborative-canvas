# Application Architecture & Technical Strategy

This document details the critical low-level engine choices made during the build pipeline of the Collaborative Canvas system.

## 🔄 1. Data Flow Pipeline
User Interactivity -> PointerEvents Interception -> Microsegment Delta Emission -> Node.js Multi-Room Broker -> Remote Client Canvas Updates.

*Instead of caching drawing matrices into heavy framebuffers, actions are fully transactional data streams.*

## 🔌 2. Custom WebSocket Event Protocol
The implementation utilizes high-frequency lightweight frames rather than monolithic structural payloads:
* `join_room (String)`: Switches socket channels on the server and retrieves localized stroke data history matrices.
* `draw_stream (Object)`: Broadcasts raw point segments `{x0, y0, x1, y1, color, width}` instantaneously during user pointer-drag tracking.
* `draw_stroke (Object)`: Fired on `pointerup` to commit the entire finished stroke to the room's persistent historical timeline buffer.
* `mouse_move (Object)`: Relays cursor delta frames globally to render absolute DOM element overlays.

## 🧮 3. Conflict Resolution & Isolated Global History Operations
To eliminate state regression anomalies (where User A undoes a line drawn concurrently by User B), the platform deploys a custom user-stamped operational history engine.

* **The Problem:** Sequential history arrays are inherently susceptible to trace corruption during multi-tenant environments.
* **The Solution:** Every stroke acts as an explicit data model containing an attached cryptographic `userId`. When a user invokes an Undo command, the server performs a reverse chronological iteration search across the historical timeline, identifying and muting *only* the operational objects belonging to that exact request profile.

## 🏎️ 4. Strategic Performance Optimizations
* **Microsegment Streaming:** Emitting mini coordinate segments over the line wire on `pointermove` circumvents canvas stalling and latency gaps, matching strict real-time standards.
* **DOM Cursors:** Rendering live cursor pointers via absolute-positioned HTML elements avoids constantly erasing and redrawing the core raw 2D Canvas bitmap matrix context, preserving a smooth 60 Frames Per Second drawing environment under intensive multi-user load conditions.