# Making scores on a server

Scores are made in the browser unless someone chooses otherwise. With a [fortissimo-api](https://claudiamatosa.github.io/fortissimo-api/) server, recordings and sheet music can be turned into scores there instead. This helps on slow devices, and in browsers without WebGPU.

## Connecting

In Settings, under "Where scores are made", "A server" asks for the address and, if the server needs one, an API key. "Connect" tries them without sending any music. Scores are made on the server only once it has answered. Until then, everything stays on the device.

The server needs:

- An `https://` address. Only a server on the same device can use `http://`.
- The address of the app in `ALLOWED_ORIGINS`, such as `https://fortissimo.claudiamatosa.dev`. Without it, browsers refuse the answers, which looks the same as a server that isn't running.

"This device" goes back to the browser. The address and key stay filled in for next time.

## What changes

- Recordings, PDFs and pictures are uploaded to the server. MusicXML still opens in the browser, as there is nothing to work out.
- Songs are still kept in the browser, along with their backing.
- The text that says music is never uploaded is replaced with where it goes.
- The first step shows the upload, then the place in the queue of the server. Cancelling also cancels the work on the server.

If the server can't be reached, the app says so and offers another try. It never goes back to the device by itself.
