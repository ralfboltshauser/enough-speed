# Enough

A download speed test that answers the question most speed tests leave open: **what can I actually do with that?**

Enough is a dependency-free static PWA. It uses Cloudflare's public speed-test edge, warms up the connection, and then adapts the number and size of concurrent downloads to the measured connection. No test data is uploaded or stored.

## Run locally

```bash
npx serve .
```

## Measurement notes

- The browser counts bytes from `ReadableStream` chunks and divides by active transfer time.
- A small warm-up and, where practical, a calibration pass reduce connection-setup noise. Connections below 1 Mbps skip the middle pass to keep the test humane.
- The final pass uses 2–4 concurrent downloads and targets roughly 5.5 seconds of data, capped at 200 MB for very fast connections.
- The result measures the path to Cloudflare's nearby edge at that moment. It is not a guarantee of performance to every service.

The approach follows the ramp-up and multi-sample principles in Cloudflare's open-source [speedtest package](https://github.com/cloudflare/speedtest). Capability markers use published bandwidth recommendations from [Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060748), [YouTube](https://support.google.com/youtube/answer/78358), and [Netflix](https://help.netflix.com/en/node/306). Low-bandwidth browsing and messaging markers are intentionally labeled as practical estimates rather than universal requirements.

## Tech

Plain HTML, CSS, and JavaScript. No framework, runtime dependency, analytics, account, or backend.
