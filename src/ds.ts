"use strict";

// ======== 业务配置（必须修改） ========
var EVENT_ACTION = "nbti_test"; // 埋点事件 action，运营必须提供
var EVENT_CATEGORY = "nsh_nbti"; // 埋点事件 category，运营必须提供
var APP_KEY = "L36"; // 游戏 key，运营必须提供

// 分享配置
var SHARE_TITLE = "逆水寒版NBTI人格测试"; // 分享标题，运营必须提供
var SHARE_DESC = "测一测？花2分钟，鉴定你的大宋隐藏成分!"; // 分享描述，运营必须提供
var SHARE_ICON = "https://img.166.net/gameyw-misc/opd/squash/20260327/103725-v9d3imsof7.png"; // 分享图标
var SQUARE_ID = "60a61f832a3be16207f9651c"; // 外网游戏圈子 ID，用于分享跳转，运营必须提供

// ======== 全局状态 ========
var userInfo = {} as Record<string, any>;
var roleInfo = {} as Record<string, any>;
var godlikeInfo = {} as Record<string, any>;

// ======== 工具函数 ========
function getUUID() {
  function s4() {
    return Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  }
  return s4() + s4() + "-" + s4() + "-" + s4() + "-" + s4() + "-" + s4() + s4() + s4();
}

// ======== 埋点上报 ========
/**
 * 统一的埋点上报封装
 * @param {object} extra -额外参数
 */
function trackEvent(extra: Record<string, any>) {
  if (typeof window.ns !== "function") {
    return;
  }

  var sp = new URLSearchParams(window.location.search);
  var openFrom = sp.get("open_from");
  var utmSource = sp.get("utm_source");

  var deviceId = undefined;
  if (window.ds && window.ds.isGodlike) {
    deviceId = godlikeInfo?.["GL-DeviceId"];
  } else {
    deviceId = getUUID();
  }

  var now = new Date();
  var time =
    now.getFullYear() +
    "-" +
    String(now.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(now.getDate()).padStart(2, "0") +
    " " +
    String(now.getHours()).padStart(2, "0") +
    ":" +
    String(now.getMinutes()).padStart(2, "0") +
    ":" +
    String(now.getSeconds()).padStart(2, "0");

  var payload = {
    open_from: openFrom || "",
    game: APP_KEY || "",
    server: roleInfo.server || "",
    role_id: roleInfo.roleId || "",
    scene: window.ds && window.ds.isGodlike ? 1 : 2,
    deviceid: deviceId,
    uid: userInfo.uid || -9999,
    bnet_id: roleInfo.roleId || "",
    time: time,
    utm_source: utmSource || "",
  };

  if (extra) {
    Object.keys(extra).forEach(function (key) {
      // @ts-ignore
      payload[key as keyof typeof payload] = extra[key];
    });
  }

  window.ns("send", {
    hitType: "event",
    eventCategory: EVENT_CATEGORY,
    eventAction: EVENT_ACTION,
    eventLabel: JSON.stringify(payload),
  });
}

// ======== 大神 SDK 初始化 ========
/**
 * 初始化大神 SDK，获取用户信息
 */
async function dsInit() {
  if (!window.ds) {
    console.warn("大神 SDK 未加载");
    return;
  }

  if (window.ds.isGodlike) {
    await window.ds.ready();

    // 获取大神信息
    try {
      var godlikeInfoRes = await window.ds.callHandler("getGodlikeInfo");
      if (godlikeInfoRes.code === 200 && godlikeInfoRes.result) {
        godlikeInfo = godlikeInfoRes.result;
      }
    } catch (e) {
      console.error("获取大神信息失败", e);
    }

    // 获取用户信息
    try {
      var myInfoRes = await window.ds.callHandler("getMyInfo");
      if (myInfoRes.code === 200 && myInfoRes.result) {
        userInfo = myInfoRes.result;
      } else {
        // 未登录，唤起登录页
        await window.ds.callHandler("openLoginPage");
      }
    } catch (e) {
      console.error("获取用户信息失败", e);
    }
  }
}

// ======== 分享初始化 ========
/**
 * 初始化分享配置
 */
function initShare() {
  var link = window.location.href;

  if (window.ds && window.ds.isGodlike) {
    // 大神 App 内
    window.ds.ready().then(function () {
      window.ds.callHandler(
        "onUpdateShareMenu",
        {
          title: SHARE_TITLE,
          desc: SHARE_DESC,
          link: link,
          imgUrl: SHARE_ICON,
          squareId: SQUARE_ID,
          refer: link,
        },
        function (error: any, data: any) {
          if (error) {
            console.error("分享配置失败", error);
            return;
          }
          console.log("分享配置成功", data);
        },
      );
    });
  } else {
    // 站外环境
    function setupMobileShare() {
      try {
        new window.MobileShare({
          imgUrl: SHARE_ICON,
          title: SHARE_TITLE,
          desc: SHARE_DESC,
        });
      } catch (e) {
        console.error("MobileShare 初始化失败", e);
      }
    }

    if (typeof window.MobileShare !== "undefined") {
      setupMobileShare();
    } else if (typeof window.onMobileShareReady === "function") {
      window.onMobileShareReady(function (error) {
        if (!error) {
          setupMobileShare();
        }
      });
    }
  }
}

// ======== Ulink 初始化 ========
/**
 * 初始化 Ulink
 */
function initUlink() {
  if (window.ds && window.ds.isGodlike) {
    // 大神 App 内不需要 Ulink
    return;
  }

  if (typeof window.onDsUlinkReady === "function") {
    window.onDsUlinkReady(function (error) {
      if (error) {
        console.error("DsUlink 加载失败", error);
        return;
      }
      // 初始化 DsUlink（生产环境）
      window.dsUlink = new window.DsUlink("production");
      window.dsUlink.initTraceInstall();
    });
  }
}

/**
 * 唤起大神 App 并跳转到圈子（仅站外环境有效）
 * @param {string} squareId -圈子 ID（可选，默认使用配置的 SQUARE_ID）
 */
function openSquareUrl(squareId?: string) {
  var targetSquareId = squareId || SQUARE_ID;
  if (!targetSquareId) {
    console.warn("未配置圈子 ID");
    return;
  }

  if (window.dsUlink) {
    window.dsUlink.open({
      params: {
        action: "circle",
        squareId: targetSquareId,
        url: window.location.href, // 回调URL
      },
      traceData: {
        event: {
          eventAction: "gotoUlink",
          eventValue: `https://app.16163.com/ds/ulinks/?action=circle&tab=game&squareId=${squareId}&url=${encodeURIComponent(
            window.location.href,
          )}`,
        },
      },
    });
  } else {
    console.warn("DsUlink 未初始化，无法跳转圈子");
  }
}

// ======== 应用初始化 ========
async function initApp() {
  // 1. 初始化大神 SDK
  await dsInit();

  // 2. 初始化分享
  initShare();

  // 3. 初始化 Ulink
  initUlink();

  // 4. 业务初始化（在此添加你的业务逻辑）
  console.log("活动初始化完成");
}

initApp();
