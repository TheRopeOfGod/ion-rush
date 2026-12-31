# ION RUSH — World Series

Serve this directory over HTTP or GitHub Pages. All six original lightweight vehicle sprites and environment textures are included. Live gameplay not verified.

## Multiplayer

Serve the game over HTTPS or localhost. Open Multiplayer, enter a driver name and create a room. Send the six-character code or use Copy invite. Friends can enter the code under Multiplayer or follow the link and press Join room. Choose a car in Garage before joining.

The host picks a circuit. Each guest presses Ready up. Changing circuits clears readiness. Start race unlocks for 2–8 connected drivers including the host. Each race runs for two laps with stock vehicles, no AI and no career rewards. Finish within 30 seconds of the winner and within four minutes overall. The host can return everyone to the lobby for a rematch.

Keep the host tab active. Leaving closes the room. Escape opens a leave menu while racing continues. Guests who leave mid-race are marked DNF. If only one driver remains the lobby reopens.

### Networking

PeerJS 1.5.5 is bundled under the MIT license (peerjs.LICENSE). Multiplayer uses public PeerJS signaling and its default ICE services. Players connect to the host via WebRTC. Network restrictions, NAT, signaling availability and the host's upload capacity can affect connectivity. Share invites only with trusted players. Anyone with the code may join an open lobby and connections can expose network addresses to peers.

The host simulates controls, drafting and collisions and broadcasts snapshots at about 30 Hz. This is casual play with a trusted host. No account or dedicated game server is required. Solo modes work independently of signaling.
