/* 1moji · ICP 备案号展示
 *
 * 要求与验收标准见 docs/icp-notice.md。
 * 只修改下面两行；两个常量都为空时，本脚本不会产生任何 DOM 和样式。
 *
 * 展示位置：随页面内容排在最后，滚动到底部才可见，不使用 position: fixed。
 */
(function () {
  "use strict";

  var ICP = "京ICP备2025135117号-4";  // 工信部备案号
  var POLICE = "";                    // 公安联网备案号，如「京公网安备 1101XXXXXXXXXXXX号」（未办就留空）

  if (!ICP && !POLICE) return;

  var CSS = [
    ".icp-notice{font:inherit;letter-spacing:.02em;color:inherit;white-space:nowrap}",
    ".icp-notice a{color:inherit;text-decoration:none;border-bottom:1px solid transparent;transition:border-color .15s ease}",
    ".icp-notice a:hover,.icp-notice a:focus-visible{border-bottom-color:currentColor}",
    ".icp-notice--standalone{margin:0;padding:16px;text-align:center;font-size:12px;line-height:1.8;color:rgba(30,27,22,.45)}",
    // 移动端底部有 74px 高的固定导航栏，独立成块时要垫高，否则备案号会被压在导航栏下面。
    "@media (max-width:1024px){.icp-notice--above-bar{padding-bottom:calc(90px + env(safe-area-inset-bottom))}}",
    "@media (max-width:480px){.icp-notice{white-space:normal}}"
  ].join("");

  function makeLink(href, text) {
    var a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = text;
    return a;
  }

  function buildNotice(standalone) {
    var box = document.createElement("div");
    box.className = "icp-notice" + (standalone ? " icp-notice--standalone" : "");
    // 放在 .footer-bottom（flex 容器）里时靠右，与左侧版权文案对称。
    if (!standalone) box.style.marginLeft = "auto";

    var hasLink = false;
    if (ICP) {
      box.appendChild(makeLink("https://beian.miit.gov.cn/", ICP));
      hasLink = true;
    }
    if (POLICE) {
      if (hasLink) box.appendChild(document.createTextNode(" · "));
      box.appendChild(makeLink("https://beian.mps.gov.cn/", POLICE));
    }
    return box;
  }

  function mount() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var bottom = document.querySelector(".footer-bottom");
    if (bottom) {
      bottom.appendChild(buildNotice(false));
      return;
    }

    var footer = document.querySelector(".footer");
    if (footer) {
      footer.appendChild(buildNotice(true));
      return;
    }

    var notice = buildNotice(true);
    // 手机端有 74px 高的固定底部导航；垫高一点，避免备案号被压在导航下面。
    if (document.querySelector(".sidebar")) notice.className += " icp-notice--above-bar";
    document.body.appendChild(notice);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
