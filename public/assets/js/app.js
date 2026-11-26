import * as Auth from "./auth.client.js";

/* =========================================================
   SMART PHARMACY MANAGEMENT SYSTEM
   APP.JS
   ========================================================= */

console.log("🚀 Pharmacy SPA Starting...");


/* =========================================================
   ROUTES
========================================================= */

const routes = {

  /* ===================================================
     SYSTEM ENTRY
  =================================================== */

  dashboard: {
    view: "/views/dashboard.html",
    script: "/modules/dashboard/dashboard.view.js",
    system: "pharmacy"
  },

  /* LINE Rich Menu destinations - placeholder modules */
  reports: {
    view: "/views/reports.html",
    script: null,
    system: "pharmacy"
  },

  notifications: {
    view: "/views/notifications.html",
    script: null,
    system: "pharmacy"
  },

  /* E-StockScan modules integrated into the Hub SPA */
  "estockscan-session": {
    view: "/views/estockscan-session.html",
    script: "/modules/estockscan/session.client.js",
    system: "emergency"
  },

  "estockscan-dispense": {
    view: "/views/estockscan-dispense.html",
    script: "/modules/estockscan/dispense.client.js",
    system: "emergency"
  },


  /* ===================================================
     VACCINE MANAGEMENT
     
     โหลดเฉพาะ HTML
     ยังไม่มี JavaScript Module
  =================================================== */

"vaccine-management": {
  view: "/views/vaccinemanagement.html",
  script: "/modules/vaccinemanagement/vaccinemanagement.client.js",
  style: "/modules/vaccinemanagement/vaccinemanagement.style.css",
  system: "pharmacy"
},

"vaccine-master": {
  view: "/views/vaccinemaster.html",
  script: "/modules/vaccinemaster/vaccinemaster.client.js",
  system: "pharmacy"
},

"vaccine-master-item": {
  view: "/views/vaccinemasteritem.html",
  script: null,
  system: "pharmacy"
},

"vaccine-master-stock": {
  view: "/views/vaccinemasterstock.html",
  script: "/modules/vaccinemasterstock/vaccinemasterstock.view.js",
  style: "/modules/vaccinemasterstock/vaccinemasterstock.css",
  system: "pharmacy"
},


"vaccine-record": {
  view: "/views/vaccinationrecord.html",
  script: "/modules/vaccinationrecord/vaccinationrecord.client.js",
  system: "pharmacy"
},




  /* ===================================================
     EMERGENCY
  =================================================== */

  "emergency-checklist": {
    view: "/views/emergencycheck.html",
    script: "/modules/emergencycheck/emergencycheck.client.js",
    system: "emergency"
  },

  /* ===================================================
     EQUIPMENT QR INSPECTION
  =================================================== */
  equipment: {
    view: "/views/equipment.html",
    script: "/modules/equipment/equipment.client.js",
    style: "/modules/equipment/equipment.style.css",
    system: "emergency"
  },

  "temperature-checklist": {
    view: "/views/temperature-checklist.html",
    script: "/modules/temperaturecheck/temperaturecheck.client.js",
    style: "/modules/temperaturecheck/temperaturecheck.style.css",
    system: "emergency"
  },

  "temperature-entry": {
    view: "/views/temperature-entry.html",
    script: "/modules/temperaturecheck/temperaturecheck.client.js",
    style: "/modules/temperaturecheck/temperaturecheck.style.css",
    system: "emergency"
  },


  /* ===================================================
     CONTROLLED DRUG
  =================================================== */

  "controlled-drug": {
    view: "/views/controlleddrug.html",
    script: "/modules/controlleddrug/controlleddrug.client.js",
    system: "controlled"
  },


  /* ===================================================
     EMERGENCY / INVENTORY
  =================================================== */

  "inventory-master": {
    view: "/views/inventory-master.html",
    script: "/modules/inventorymaster/inventorymaster.client.js",
    system: "emergency"
  },


  "receive-stock": {
    view: "/views/receive-stock.html",
    script: "/modules/receivestock/receivestock.client.js",
    system: "emergency"
  },


  "inventorydispense": {
    view: "/views/inventorydispense.html",
    script: "/modules/inventorydispense/inventorydispense.client.js",
    system: "emergency"
  },


  /* ===================================================
     CONTROLLED DRUG
  =================================================== */

  receivedrug: {
    view: "/views/receivedrug.html",
    script: "/modules/receivedrug/receivedrug.client.js",
    system: "controlled"
  },


  dispense: {
    view: "/views/dispense.html",
    script: "/modules/dispense/dispense.client.js",
    system: "controlled"
  },


  stockout: {
    view: "/views/stock-balance.html",
    script: "/modules/drugbalance/stockbalance.client.js",
    system: "controlled"
  },


  /* ===================================================
     DAILY CHECK
  =================================================== */

  dailycheck: {
    view: "/views/dailycheck.html",
    script: "/modules/dailycheck/dailycheck.client.js",
    system: "controlled"
  },

  "user-management": {
    view: "/views/usermanagement.html",
    script: "/modules/auth/users.client.js",
    system: "admin"
  },

  "branch-management": {
    view: "/views/branchmanagement.html",
    script: "/modules/branches/branches.client.js",
    system: "admin"
  },

  "branch-inventory-list": {
    view: "/views/branchinventorylist.html",
    script: "/modules/branchinventorylist/branchinventorylist.client.js",
    system: "emergency"
  }

};


/* =========================================================
   ROUTE ALIASES
========================================================= */

const aliases = {

  /* ===================================================
     Inventory
  =================================================== */

  inventory:
    "inventory-master",

  "inventory-master":
    "inventory-master",


  /* ===================================================
     Receive
  =================================================== */

  receive:
    "receive-stock",

  inventorystock:
    "receive-stock",

  "inventory-stock":
    "receive-stock",

  "receive-stock":
    "receive-stock",


  /* ===================================================
     Inventory Dispense
  =================================================== */

  "inventory-dispense":
    "inventorydispense",

  inventorydispense:
    "inventorydispense",

  "inventory-dispense-stock":
    "inventorydispense",


  /* ===================================================
     IMPORTANT

     stockout = Inventory Dispense
     ใน Emergency Inventory
  =================================================== */

  stockout:
    "inventorydispense",


  /* ===================================================
     Daily Check
  =================================================== */

  dailycheck:
    "dailycheck",


  /* ===================================================
     Emergency
  =================================================== */

  emergency:
    "emergency-checklist",


  /* ===================================================
     Controlled Drug
  =================================================== */

  controlled:
    "controlled-drug",

  controlleddrug:
    "controlled-drug",

};


let currentModule = null;
let currentRoute = null;

/* =========================================================
   NAVIGATION GUARDS
   - navigationToken: ถ้าผู้ใช้กดเมนูใหม่ระหว่างที่หน้าเดิมยังโหลดไม่เสร็จ
     ให้ยกเลิกการโหลดเดิม ไม่ให้ init() ของ module เก่าทำงานบน View ใหม่
   - navigationBound: ผูก click handler กลางเพียงครั้งเดียว
========================================================= */

let navigationToken = 0;
let navigationBound = false;

function isStaleNavigation(token) {
  return token !== navigationToken;
}

/* =========================================================
   CURRENT ROUTE STYLE
========================================================= */

let currentRouteStyle = null;


/* =========================================================
   NORMALIZE ROUTE
========================================================= */

function normalizeRoute(route) {

  if (!route) {
    return "dashboard";
  }


  const key =
    String(route)
      .trim()
      .toLowerCase();


  /* ===================================================
     Direct route
  =================================================== */

  if (routes[key]) {
    return key;
  }


  /* ===================================================
     Alias
  =================================================== */

  if (aliases[key]) {
    return aliases[key];
  }


  return null;

}


/* =========================================================
   DESTROY CURRENT MODULE
========================================================= */

async function destroyCurrentModule() {

  if (!currentModule) {
    return;
  }


  try {

    if (
      typeof currentModule.destroy ===
      "function"
    ) {

      console.log(
        "🧹 DESTROY MODULE"
      );


      await currentModule.destroy();

    }

  } catch (err) {

    console.error(
      "❌ MODULE DESTROY ERROR:",
      err
    );

  }


  currentModule = null;

}

/* =========================================================
   LOAD ROUTE STYLE
========================================================= */

async function loadRouteStyle(styleUrl) {

  /* ไม่มี CSS */
  if (!styleUrl) {

    console.log(
      "ℹ️ ROUTE นี้ไม่มี CSS"
    );

    return;

  }

  console.log(
    "🎨 LOAD STYLE:",
    styleUrl
  );


  /* =====================================================
     REMOVE STYLE เดิม
  ===================================================== */

  removeRouteStyle();


  /* =====================================================
     Cache Busting
  ===================================================== */

  const separator =
    styleUrl.includes("?")
      ? "&"
      : "?";


  const finalUrl =
    `${styleUrl}${separator}t=${Date.now()}`;


  const link =
    document.createElement("link");


  link.rel =
    "stylesheet";


  link.href =
    finalUrl;


  link.dataset.routeStyle =
    "true";


  /* =====================================================
     รอให้ CSS โหลดเสร็จ
     ผูก onload/onerror ก่อน appendChild เพื่อป้องกัน
     browser ที่โหลดไฟล์จาก cache เร็ว จนพลาด event
  ===================================================== */

  await new Promise(
    (resolve, reject) => {

      link.onload = () => {

        console.log(
          "✅ STYLE LOADED:",
          styleUrl
        );

        resolve();

      };


      link.onerror = () => {

        console.error(
          "❌ STYLE LOAD ERROR:",
          styleUrl
        );

        link.remove();

        currentRouteStyle =
          null;

        reject(
          new Error(
            `ไม่สามารถโหลด CSS ได้: ${styleUrl}`
          )
        );

      };

      document.head.appendChild(link);

      currentRouteStyle = link;

    }
  );

}


/* =========================================================
   REMOVE ROUTE STYLE
========================================================= */

function removeRouteStyle() {

  if (currentRouteStyle) {

    console.log(
      "🧹 REMOVE STYLE:",
      currentRouteStyle.href
    );


    currentRouteStyle.remove();


    currentRouteStyle =
      null;

  }


  /*
     เผื่อกรณี module เดิมสร้าง style เอง
  */

  document
    .querySelectorAll(
      'link[data-route-style="true"]'
    )
    .forEach(
      link => link.remove()
    );

}


/* =========================================================
   LOAD VIEW
========================================================= */

async function loadView(viewUrl) {

  console.log(
    "📄 LOAD VIEW:",
    viewUrl
  );


  const app =
    document.getElementById("app");


  if (!app) {

    throw new Error(
      "#app ไม่พบใน index.html"
    );

  }


  const response =
    await fetch(
      viewUrl,
      {
        cache: "no-store"
      }
    );


  if (!response.ok) {

    throw new Error(
      `ไม่สามารถโหลด View ได้ (${response.status}) : ${viewUrl}`
    );

  }


  const html =
    await response.text();


  app.innerHTML =
    html;


  return html;

}


/* =========================================================
   LOAD MODULE
========================================================= */

async function loadModule(scriptUrl) {

  console.log(
    "📦 LOAD MODULE:",
    scriptUrl
  );


  /*
     ป้องกันการเรียก import(null)
  */

  if (!scriptUrl) {

    console.log(
      "ℹ️ ไม่มี Module สำหรับ Route นี้"
    );

    return null;

  }


  /*
     =====================================================
     Cache Busting
     
     ป้องกัน Browser ใช้ JS เก่า
  =====================================================
  */

  const separator =
    scriptUrl.includes("?")
      ? "&"
      : "?";


  const moduleUrl =
    `${scriptUrl}${separator}t=${Date.now()}`;


  const module =
    await import(
      moduleUrl
    );


  console.log(
    "📦 MODULE LOADED:",
    module
  );


  return module;

}


/* =========================================================
   INIT MODULE
========================================================= */

async function initModule(module) {

  if (
    !module ||
    typeof module.init !==
    "function"
  ) {

    console.warn(
      "⚠️ MODULE ไม่มี init()"
    );

    return;

  }


  console.log(
    "🚀 INIT RUN"
  );


  await module.init();

}


/* =========================================================
   UPDATE ACTIVE SIDEBAR
========================================================= */

function updateSidebarActive(route) {

  document
    .querySelectorAll(
      "[data-route]"
    )
    .forEach(el => {

      const target =
        normalizeRoute(
          el.dataset.route
        );


      el.classList.toggle(
        "active",
        target === route
      );

    });

}


/* =========================================================
   UPDATE INTERNAL MENU
========================================================= */

function updateInternalMenu(route) {

  document
    .querySelectorAll(
      "[data-page]"
    )
    .forEach(el => {

      const page =
        el.dataset.page;


      let target =
        normalizeRoute(page);


      /* =================================================
         Emergency menu
      ================================================= */

      if (
        page === "inventory"
      ) {

        target =
          "inventory-master";

      }


      if (
        page === "receive"
      ) {

        target =
          "receive-stock";

      }


      if (
        page === "stockout"
      ) {

        target =
          "inventorydispense";

      }


      if (
        page === "check"
      ) {

        target =
          "emergency-checklist";

      }


      if (
        page === "report"
      ) {

        target =
          "dashboard";

      }


      el.classList.toggle(
        "active",
        target === route
      );

    });


  /* =================================================
     รองรับ data-route
     ภายใน View
  ================================================= */

  document
    .querySelectorAll(
      ".ems-check-menu-btn[data-route]"
    )
    .forEach(el => {

      const target =
        normalizeRoute(
          el.dataset.route
        );


      el.classList.toggle(
        "active",
        target === route
      );

    });

}


/* =========================================================
   CENTRAL SPA NAVIGATION
   Single delegated handler for all route/page buttons.
========================================================= */

function bindNavigation() {

  if (navigationBound) {
    return;
  }

  navigationBound = true;

  document.addEventListener(
    "click",
    async event => {

      const button =
        event.target.closest(
          "[data-route], [data-page]"
        );

      if (!button) {
        return;
      }

      if (button.tagName === "A") {
        event.preventDefault();
      }

      let route =
        button.dataset.route || "";

      if (!route) {
        const page =
          button.dataset.page || "";

        const pageMap = {
          inventory: "inventory-master",
          receive: "receive-stock",
          stockout: "inventorydispense",
          check: "emergency-checklist",
          report: "dashboard",
          dailycheck: "dailycheck",
          inventorydispense: "inventorydispense",
          "inventory-dispense": "inventorydispense",
          "vaccine-master": "vaccine-master",
          "vaccine-master-stock": "vaccine-master-stock",
          "vaccine-record": "vaccine-record"
        };

        route =
          pageMap[page] ||
          normalizeRoute(page);
      }

      if (!route) {
        return;
      }

      event.preventDefault();

      console.log(
        "🧭 CENTRAL NAVIGATION:",
        route
      );

      await navigate(route);
    }
  );

}

/* =========================================================
   NAVIGATE
========================================================= */

async function navigate(route) {

  console.log(
    "🧭 NAVIGATE:",
    route
  );


  const normalized =
    normalizeRoute(route);


  if (!normalized) {

    console.error(
      "❌ ROUTE NOT FOUND:",
      route
    );


    /*
       แจ้งเฉพาะ Console
       ไม่ทำให้ระบบล่ม
    */

    return;

  }

  if (["user-management", "branch-management"].includes(normalized) && Auth.getCurrentUser()?.role !== "ADMIN") {
    await navigateWithoutHistory("dashboard");
    return;
  }

  const config =
    routes[normalized];


  if (!config) {

    console.error(
      "❌ ROUTE CONFIG NOT FOUND:",
      normalized
    );

    return;

  }


  console.log(
    "✅ ROUTE FOUND:",
    normalized,
    config
  );


  const token =
    ++navigationToken;


  /* =====================================================
     1. DESTROY MODULE เดิม
  ===================================================== */

  await destroyCurrentModule();

  if (isStaleNavigation(token)) {
    return;
  }


  /* =====================================================
     2. LOAD VIEW
  ===================================================== */

try {

  await loadView(
    config.view
  );


  await loadRouteStyle(
    config.style
  );

} catch (err) {

    if (isStaleNavigation(token)) {
      return;
    }

    console.error(
      "❌ VIEW LOAD ERROR:",
      err
    );


    const app =
      document.getElementById(
        "app"
      );


    if (app) {

      app.innerHTML = `

        <div
          style="
            padding:40px;
            text-align:center;
            font-family:Prompt,sans-serif;
          "
        >

          <h2>
            ไม่สามารถเปิดหน้านี้ได้
          </h2>

          <p>
            ${config.view}
          </p>

        </div>

      `;

    }


    return;

  }

  if (isStaleNavigation(token)) {
    return;
  }


  /* =====================================================
     3. UPDATE ACTIVE MENU
  ===================================================== */

  updateSidebarActive(
    normalized
  );


  updateInternalMenu(
    normalized
  );


  /* =====================================================
     4. LOAD MODULE
     
     ถ้า route มี script → โหลด module
     ถ้า script เป็น null → ข้าม
  ===================================================== */

  if (config.script) {

    try {

      const module =
        await loadModule(
          config.script
        );

      if (isStaleNavigation(token)) {
        return;
      }


      currentModule =
        module;


      /* =================================================
         5. INIT MODULE
      ================================================= */

      await initModule(
        module
      );


    } catch (err) {

      if (isStaleNavigation(token)) {
        return;
      }

      console.error(
        "❌ MODULE ERROR:",
        err
      );


      const app =
        document.getElementById(
          "app"
        );


      if (app) {

        app.insertAdjacentHTML(
          "beforeend",
          `

            <div
              style="
                margin:20px;
                padding:16px;
                border-radius:12px;
                background:#fee2e2;
                color:#991b1b;
                font-family:Prompt,sans-serif;
              "
            >

              <strong>
                ไม่สามารถโหลด Module ได้
              </strong>

              <br>

              ${config.script}

            </div>

          `
        );

      }


      return;

    }

  } else {

    console.log(
      "ℹ️ ROUTE นี้ไม่มี Module:",
      normalized
    );


    currentModule =
      null;

  }


  /* =====================================================
     6. CURRENT ROUTE
  ===================================================== */

  currentRoute =
    normalized;


  /* =====================================================
     7. HISTORY
  ===================================================== */

  try {

    history.pushState(
      {
        route:
          normalized
      },
      "",
      `#${normalized}`
    );

  } catch (err) {

    console.warn(
      "⚠️ History error:",
      err
    );

  }

}


/* =========================================================
   WINDOW NAVIGATION
========================================================= */

window.navigate =
  navigate;


/* =========================================================
   BACKWARD COMPATIBILITY
========================================================= */

window.loadView =
  navigate;


/* =========================================================
   BROWSER BACK / FORWARD
========================================================= */

window.addEventListener(
  "popstate",
  async event => {

    const route =
      event.state?.route ||
      location.hash
        .replace(
          /^#/,
          ""
        );


    const target =
      normalizeRoute(
        route
      ) ||
      "dashboard";


    /*
       ป้องกัน pushState ซ้ำ
    */

    await navigateWithoutHistory(
      target
    );

  }
);


/* =========================================================
   NAVIGATE WITHOUT HISTORY
========================================================= */

async function navigateWithoutHistory(
  route
) {

  let normalized =
    normalizeRoute(route);


  if (!normalized) {
    return;
  }

  if (["user-management", "branch-management"].includes(normalized) && Auth.getCurrentUser()?.role !== "ADMIN") {
    normalized = "dashboard";
  }

  const config =
    routes[normalized];


  if (!config) {
    return;
  }


  const token =
    ++navigationToken;


  /* =====================================================
     1. DESTROY MODULE เดิม
  ===================================================== */

  await destroyCurrentModule();

  if (isStaleNavigation(token)) {
    return;
  }


  /* =====================================================
     2. LOAD VIEW
  ===================================================== */

  try {

    await loadView(
      config.view
    );

    /* โหลด CSS ของ Route ให้เหมือน navigate() */
    await loadRouteStyle(
      config.style
    );

  } catch (err) {

    console.error(
      "❌ VIEW / STYLE LOAD ERROR:",
      err
    );

    return;

  }

  if (isStaleNavigation(token)) {
    return;
  }


  /* =====================================================
     3. UPDATE MENU
  ===================================================== */

  updateSidebarActive(
    normalized
  );


  updateInternalMenu(
    normalized
  );


  /* =====================================================
     4. LOAD MODULE
     
     ถ้ามี script → โหลด
     ถ้าไม่มี script → ข้าม
  ===================================================== */

  if (config.script) {

    try {

      const module =
        await loadModule(
          config.script
        );

      if (isStaleNavigation(token)) {
        return;
      }


      currentModule =
        module;


      await initModule(
        module
      );


    } catch (err) {

      console.error(
        "❌ MODULE ERROR:",
        err
      );

    }

  } else {

    console.log(
      "ℹ️ ROUTE นี้ไม่มี Module:",
      normalized
    );


    currentModule =
      null;

  }


  /* =====================================================
     5. CURRENT ROUTE
  ===================================================== */

  currentRoute =
    normalized;

}


/* =========================================================
   INITIAL ROUTE
========================================================= */

async function startApplication() {

  bindNavigation();

  console.log(
    "🚀 Pharmacy SPA Ready"
  );


  /* =====================================================
     Bind ครั้งเดียว
  ===================================================== */
/* =====================================================
     อ่าน hash
  ===================================================== */

  let initialRoute =
    location.hash
      .replace(
        /^#/,
        ""
      )
      .trim();


  /* =====================================================
     ถ้าไม่มี route
     ใช้ dashboard
  ===================================================== */

  initialRoute =
    normalizeRoute(
      initialRoute
    ) ||
    "dashboard";


  console.log(
    "🏁 INITIAL ROUTE:",
    initialRoute
  );


  /* =====================================================
     โหลดหน้าแรก
  ===================================================== */

  await navigateWithoutHistory(
    initialRoute
  );


  /* =====================================================
     ถ้าไม่มี hash
     สร้าง hash โดยไม่ reload
  ===================================================== */

  if (
    !location.hash
  ) {

    history.replaceState(
      {
        route:
          initialRoute
      },
      "",
      `#${initialRoute}`
    );

  }

}


async function boot() {
  Auth.initUserPanel();
  Auth.setLoginHandler(async (user) => {
    Auth.showApp(user);
    Auth.initUserPanel();
    history.replaceState({ route: "dashboard" }, "", "#dashboard");
    await startApplication();
  });

  const user = await Auth.checkSession();
  if (!user) {
    Auth.showLogin();
    return;
  }

  Auth.showApp(user);
  await startApplication();
}


/* =========================================================
   DOM READY
========================================================= */

if (
  document.readyState ===
  "loading"
) {

  document.addEventListener(
    "DOMContentLoaded",
    boot,
    {
      once: true
    }
  );

} else {

  boot();

}

