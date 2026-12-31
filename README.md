# ION RUSH — World Series

Serve this directory over HTTP or GitHub Pages. All six original lightweight vehicle sprites and environment textures are included. Live gameplay not verified.

## Phones and tablets

The game switches to touch controls when it is played with fingers, and back as soon as a driving key is pressed.

- The car accelerates by itself. Turn **Auto throttle** off under Controls or on the pause screen to get a GO button instead.
- Left thumb steers. Slide between the arrows without lifting.
- Right thumb holds BOOST or BRAKE. The boost button is also the gauge: it empties as energy is used.
- It works upright and sideways. Sideways shows more of the road.
- iPhones cannot show a web page in full screen. Use Share, then Add to Home Screen, and open the game from there.

All touch styling is in `touch.css`, on top of `style.css`.

## Multiplayer

Serve the game over HTTPS or localhost. Open Multiplayer, enter a driver name and create a room. Send the six-character code or use Copy invite. Friends can enter the code under Multiplayer or follow the link and press Join room. Choose a car in Garage before joining.

The host picks a circuit. Each guest presses Ready up. Changing circuits clears readiness. Start race unlocks for 2–8 connected drivers including the host. Each race runs for two laps with stock vehicles, no AI and no career rewards. Finish within 30 seconds of the winner and within four minutes overall. The host can return everyone to the lobby for a rematch.

The host keeps the game open for everyone. It may sit in a background tab on a computer, but a phone that is locked or in another app pauses the race. Leaving closes the room. Escape opens a leave menu while racing continues. Guests who leave mid-race are marked DNF. If only one driver remains the lobby reopens.

A driver whose connection drops keeps their seat for 15 seconds and is put back in it automatically, also in the middle of a race.

### Networking

There is no game server and nobody needs an account. `net.js` connects each guest to the host and tries two routes at the same time:

1. **Direct.** WebRTC through PeerJS 1.5.5, which is bundled under the MIT license (peerjs.LICENSE). Fastest, but many networks block it, such as mobile data and shared or strict routers.
2. **Relay.** If no direct route opens within five seconds, or it fails later, messages go through free public MQTT relays over secure WebSocket (shiftr.io, HiveMQ and EMQX at once, so one may be down). shiftr.io uses the ordinary web port, 443, so this also works on networks that close other ports.

Messages on the relays are encrypted with a key made from the room code. The relays are meant for light use and come with no guarantee. If the game gets a lot of players, run your own and put it in `RELAYS` at the top of `net.js`.

The host simulates controls, drafting and collisions and sends about 30 updates a second on the direct route and 15 on the relay. This is casual play with a trusted host. Share invites only with people you trust: anyone with the code may join an open lobby, and a direct connection can show players each other's network address. Solo modes work without any connection.
