# Working offline

Once opened, the app works without a connection: a service worker keeps its files, and the large ones (the audio runtime and the PDF reader) the first time they are used.

A new version is fetched by itself whenever the app opens or the connection comes back, and is used the next time the app opens. Settings looks for one as soon as it opens, and shows whether this is the latest version. If a new one is ready, an Update button opens it at once.
