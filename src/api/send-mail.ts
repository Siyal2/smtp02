import { Hono } from "hono";
import { v4 as uuidv4 } from "uuid";

import Track from "../model/track.model";
import { sendMail } from "../utils/sendMail";

const app = new Hono();

const demoPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Email Tracking Demo</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: Arial, Helvetica, sans-serif;
        color: #17202a;
        background: #f6f8fb;
      }
      main {
        width: min(1120px, calc(100% - 32px));
        margin: 0 auto;
        padding: 32px 0;
      }
      header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: flex-end;
        padding-bottom: 20px;
        border-bottom: 1px solid #dce3ec;
      }
      h1 {
        margin: 0 0 8px;
        font-size: 32px;
        line-height: 1.1;
      }
      p { margin: 0; color: #52616f; line-height: 1.5; }
      .status {
        padding: 8px 12px;
        border: 1px solid #b9d8ca;
        color: #1d6b4f;
        background: #eefaf4;
        border-radius: 6px;
        white-space: nowrap;
      }
      .layout {
        display: grid;
        grid-template-columns: 1.1fr 0.9fr;
        gap: 24px;
        margin-top: 24px;
      }
      section {
        background: #ffffff;
        border: 1px solid #dce3ec;
        border-radius: 8px;
        padding: 20px;
      }
      h2 {
        margin: 0 0 16px;
        font-size: 18px;
      }
      label {
        display: block;
        margin: 14px 0 6px;
        font-weight: 700;
        font-size: 14px;
      }
      input, textarea {
        width: 100%;
        border: 1px solid #c8d2de;
        border-radius: 6px;
        padding: 11px 12px;
        font: inherit;
        color: #17202a;
        background: #ffffff;
      }
      textarea {
        min-height: 150px;
        resize: vertical;
      }
      button {
        border: 0;
        border-radius: 6px;
        padding: 11px 14px;
        font-weight: 700;
        cursor: pointer;
      }
      .primary {
        width: 100%;
        margin-top: 16px;
        color: #ffffff;
        background: #1769aa;
      }
      .secondary {
        color: #1769aa;
        background: #eaf3fb;
      }
      .metric {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        margin: 16px 0;
      }
      .metric div {
        border: 1px solid #dce3ec;
        border-radius: 8px;
        padding: 16px;
      }
      .metric strong {
        display: block;
        font-size: 30px;
        margin-top: 6px;
      }
      code {
        display: block;
        overflow-wrap: anywhere;
        padding: 12px;
        border-radius: 6px;
        background: #f1f4f8;
        color: #23313f;
      }
      .actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        margin-top: 14px;
      }
      .notice {
        margin-top: 14px;
        padding: 12px;
        border-radius: 6px;
        background: #fff7e6;
        color: #715214;
      }
      .error {
        background: #fdeeee;
        color: #9b2828;
      }
      @media (max-width: 760px) {
        header, .layout { display: block; }
        section { margin-top: 16px; }
        .status { display: inline-block; margin-top: 12px; }
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <div>
          <h1>Email Tracking Demo</h1>
          <p>Send a tracked email, open it, then refresh the stats to show the recorded open.</p>
        </div>
        <div class="status">Server running</div>
      </header>

      <div class="layout">
        <section>
          <h2>Send Demo Email</h2>
          <form id="mailForm">
            <label for="to">Recipient email</label>
            <input id="to" name="to" type="email" required placeholder="client@example.com" />

            <label for="subject">Subject</label>
            <input id="subject" name="subject" required value="Demo: Email Tracking Test" />

            <label for="html">Email HTML</label>
            <textarea id="html" name="html" required><h2>Hello!</h2><p>This is a demo email with open tracking enabled.</p></textarea>

            <button class="primary" type="submit">Send tracked email</button>
          </form>
          <div id="message" class="notice" hidden></div>
        </section>

        <section>
          <h2>Tracking Result</h2>
          <p>After sending, open the received email and allow images. Then refresh the stats here.</p>

          <div class="metric">
            <div>
              <span>Opens</span>
              <strong id="opens">0</strong>
            </div>
            <div>
              <span>Unique IPs</span>
              <strong id="ipCount">0</strong>
            </div>
          </div>

          <label>Tracking ID</label>
          <code id="trackingId">Send an email first</code>

          <label>Tracking pixel URL</label>
          <code id="trackingUrl">Send an email first</code>

          <div class="actions">
            <button class="secondary" id="refreshStats" type="button">Refresh stats</button>
            <button class="secondary" id="openPixel" type="button">Open pixel URL</button>
          </div>
        </section>
      </div>
    </main>

    <script>
      const form = document.getElementById("mailForm");
      const message = document.getElementById("message");
      const trackingId = document.getElementById("trackingId");
      const trackingUrl = document.getElementById("trackingUrl");
      const opens = document.getElementById("opens");
      const ipCount = document.getElementById("ipCount");
      const refreshStats = document.getElementById("refreshStats");
      const openPixel = document.getElementById("openPixel");
      let currentTrackingId = "";

      const showMessage = (text, isError = false) => {
        message.textContent = text;
        message.hidden = false;
        message.className = isError ? "notice error" : "notice";
      };

      const loadStats = async () => {
        if (!currentTrackingId) {
          showMessage("Send an email first, then refresh stats.", true);
          return;
        }

        const response = await fetch("/mail-stats/" + currentTrackingId);
        const data = await response.json();

        if (!response.ok) {
          showMessage(data.error || "Could not load stats.", true);
          return;
        }

        opens.textContent = data.opens;
        ipCount.textContent = data.userIPs.length;
        showMessage("Stats refreshed.");
      };

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("Sending email...");

        const payload = {
          to: form.to.value,
          subject: form.subject.value,
          html: form.html.value,
        };

        const response = await fetch("/send-mail", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await response.json();

        if (!response.ok) {
          showMessage(data.error || "Mail failed to send.", true);
          return;
        }

        currentTrackingId = data.trackingId;
        trackingId.textContent = currentTrackingId;
        trackingUrl.textContent = location.origin + "/track-mail/" + currentTrackingId;
        opens.textContent = "0";
        ipCount.textContent = "0";
        showMessage("Email sent. Open the received email, then refresh stats.");
      });

      refreshStats.addEventListener("click", loadStats);
      openPixel.addEventListener("click", () => {
        if (!currentTrackingId) {
          showMessage("Send an email first.", true);
          return;
        }
        window.open("/track-mail/" + currentTrackingId, "_blank");
      });
    </script>
  </body>
</html>`;

app.get("/demo", (c) => c.html(demoPage));
app.get("/send-mail", (c) => c.html(demoPage));

app.post("/send-mail", async (c) => {
  try {
    const { to, subject, html } = await c.req.json<{
      to?: string;
      subject?: string;
      html?: string;
    }>();

    if (!to || !subject || !html) {
      return c.json({ error: "to, subject, and html are required" }, 400);
    }

    const trackingId = uuidv4();
    const baseUrl = process.env.APP_BASE_URL ?? "http://localhost:3000";
    const trackingPixel = `<img src="${baseUrl}/track-mail/${trackingId}" width="1" height="1" style="display:none" alt="" />`;

    await Track.create({ trackingId });
    await sendMail({
      to,
      subject,
      html: `${html}${trackingPixel}`,
    });

    return c.json({ message: "Mail sent", trackingId });
  } catch (error) {
    console.error(error);
    return c.json({ error: "Failed to send mail" }, 500);
  }
});

app.get("/mail-stats/:id", async (c) => {
  try {
    const trackingId = c.req.param("id");
    const track = await Track.findOne({ trackingId });

    if (!track) {
      return c.json({ error: "Tracking ID not found" }, 404);
    }

    return c.json({
      trackingId: track.trackingId,
      opens: track.opens,
      userIPs: track.userIPs,
    });
  } catch (error) {
    console.error(error);
    return c.json({ error: "Failed to load mail stats" }, 500);
  }
});

export default app;
