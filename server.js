require("dotenv").config();
require("module-alias/register");

const express = require("express");
const path = require("path");
const { createSessionMiddleware } = require("./src/config/session");

const app = express();

// Render terminates HTTPS at its proxy; trust one proxy hop so Secure cookies work.
app.set('trust proxy', 1);
app.disable("x-powered-by");

/* =====================================================
 * SECURITY / CORE MIDDLEWARE
===================================================== */

// Basic security headers (no extra dependency required).
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  if (req.path.startsWith("/api/")) {
    // API responses can contain patient/staff data; never cache them.
    res.setHeader("Cache-Control", "no-store");
  }
  next();
});

app.use(express.json({ limit: "1mb" }));

// Persistent auth session must be available to every API route and middleware.
app.use(createSessionMiddleware());

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb"
  })
);


/* =====================================================
 * API ROUTER
===================================================== */

const apiRoutes =
  require("./src/routes/index");


/* =====================================================
 * STICKER PRINT
 * Page + client script only. The module folder also holds
 * server-side code (controller/repository), which must not be
 * downloadable, so only an allow-list of files is served.
===================================================== */

const stickerRoutes =
  require("./src/modules/sticker-print/sticker.routes");

app.use(
  "/sticker-print",
  stickerRoutes
);

const STICKER_PUBLIC_FILES = new Set([
  "sticker.view.html",
  "sticker.js"
]);

app.get(
  "/modules/sticker-print/:file",
  (req, res, next) => {
    const file = String(req.params.file || "");
    if (!STICKER_PUBLIC_FILES.has(file)) return next();
    return res.sendFile(
      path.join(__dirname, "src/modules/sticker-print", file)
    );
  }
);


/* =====================================================
 * CENTRAL MODULE API ROUTES
===================================================== */

app.use(
  "/api",
  apiRoutes
);


/* =====================================================
 * API 404 HANDLER
===================================================== */

app.use(
  "/api",
  (
    req,
    res
  ) => {

    res
      .status(404)
      .json({

        ok: false,

        message:
          `API not found: ${req.originalUrl}`

      });

  }
);


/* =====================================================
 * STATIC FILES
===================================================== */

app.use(
  express.static(
    path.join(
      __dirname,
      "public"
    )
  )
);


/* =====================================================
 * SPA FALLBACK
 *
 * NON-API ONLY. Requests for missing files (paths with an
 * extension such as .js/.css/.png) return 404 instead of
 * index.html, so a broken asset link is visible as a 404
 * rather than a confusing MIME-type error in the browser.
===================================================== */

app.get(
  "*",
  (
    req,
    res
  ) => {

    if (path.extname(req.path)) {
      return res.status(404).send("Not found");
    }

    res.sendFile(
      path.join(
        __dirname,
        "public",
        "index.html"
      )
    );

  }
);


/* =====================================================
 * GLOBAL ERROR HANDLER
===================================================== */

app.use(
  (
    err,
    req,
    res,
    next
  ) => {

    // Malformed JSON body / oversized payload / upload limits are client errors.
    if (err && err.type === "entity.parse.failed") {
      return res.status(400).json({ ok: false, message: "รูปแบบข้อมูล JSON ไม่ถูกต้อง" });
    }

    if (err && (err.type === "entity.too.large" || err.code === "LIMIT_FILE_SIZE")) {
      return res.status(413).json({ ok: false, message: "ข้อมูลหรือไฟล์มีขนาดใหญ่เกินกำหนด" });
    }

    console.error(
      "🔥 SERVER ERROR:",
      err
    );

    res
      .status(500)
      .json({

        ok: false,

        message:
          "Internal Server Error"

      });

  }
);


/* =====================================================
 * START SERVER
===================================================== */

const PORT =
  process.env.PORT ||
  2003;

app.listen(
  PORT,
  () => {

    console.log(
      `🚀 Server running: http://localhost:${PORT}`
    );

  }
);
