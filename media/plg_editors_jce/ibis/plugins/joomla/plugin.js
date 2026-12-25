/* jce - 3.0.8 | 2026-12-14 | https://www.joomlacontenteditor.net | Source: https://github.com/widgetfactory/jce | Copyright (C) 2006 - 2026 Ryan Demmer. All rights reserved | GNU/GPL Version 2 or later - http://www.gnu.org/licenses/gpl-2.0.html */
!function() {
    var Joomla = window.Joomla || null, each = tinymce.each, DOM = tinymce.DOM;
    tinymce.PluginManager.add("joomla", function(ed, url) {
        this.createControl = function(n, cm) {
            var plugins, ctrl;
            return "joomla" === n && ((n = ed.settings.joomla_xtd_buttons || {})[ed.id] || n.__jce__ || n.ckeditor) && (plugins = n[ed.id] || n.__jce__ || n.ckeditor || []).length ? (ctrl = cm.createSplitButton("joomla", {
                title: "joomla.buttons",
                icon: "joomla"
            }), function(ed) {
                var ckModal = DOM.select('.modal[id^="ckeditor_"][id$="_modal"]');
                "ckeditor" !== ed.id && each(ckModal, function(modal) {
                    var id, url, ifr, iframe;
                    DOM.get(modal.id.replace("ckeditor_", ed.id + "_")) || (id = (modal = modal.cloneNode(!0)).id, 
                    url = modal.getAttribute("data-url"), ifr = modal.getAttribute("data-iframe"), 
                    url && id && (id = id.replace("ckeditor_", ed.id + "_"), url = url.replace(/=ckeditor\b/g, "=" + ed.id)), 
                    (iframe = (ifr = DOM.create("div", {}, DOM.decode(ifr))).firstChild) && iframe.setAttribute("src", url), 
                    modal.setAttribute("id", id), modal.setAttribute("data-url", url), 
                    modal.setAttribute("data-iframe", ifr.innerHTML), modal.innerHTML = modal.innerHTML.replace(/'ckeditor'/g, `'${ed.id}'`), 
                    document.body.appendChild(modal), Joomla.initialiseModal(modal));
                });
            }(ed), ctrl.onRenderMenu.add(function(ctrl, menu) {
                var ed = ctrl.editor, vp = ed.dom.getViewPort(), jModalCloseCore = (each(plugins, function(plg, name) {
                    var href = (href = plg.href || "") && (href = (href = ed.dom.decode(href)).replace(/(__jce__|ckeditor)/gi, ed.id)).replace(/(e_name|editor)=([\w_]+)/gi, "$1=" + ed.id), modalId = plg.id.replace(/(__jce__|ckeditor)/gi, ed.id) + "_modal", item = menu.add({
                        id: ed.dom.uniqueId(),
                        title: plg.title,
                        icon: plg.icon,
                        svg: plg.svg || "",
                        onclick: function(e) {
                            var modal, buttons = [ {
                                id: "cancel",
                                title: ed.getLang("cancel", "Cancel")
                            } ];
                            if (item.setSelected(!1), ed.lastSelectionBookmark = ed.selection.getBookmark(1), 
                            plg.options && plg.options.confirmCallback && buttons.unshift({
                                id: "confirm",
                                title: plg.options.confirmText || ed.getLang("insert", "Insert"),
                                classes: "primary",
                                onsubmit: function(e) {
                                    var cb = plg.options.confirmCallback, fn = "function" == typeof cb ? cb : function() {
                                        for (var parts = String(cb).trim().split("."), obj = window, i = 0; i < parts.length && obj; i++) obj = obj[parts[i]];
                                        return "function" == typeof obj ? obj : null;
                                    }();
                                    fn && fn.call(window);
                                }
                            }), plg.action) {
                                try {
                                    ed.editorXtdButtons(plg);
                                } catch (e) {
                                    console.log("This option is not supported");
                                }
                                return !0;
                            }
                            return href ? (plg.bsModal ? (modal = DOM.get(modalId)) && modal.open() : (ed.windowManager.open({
                                file: href,
                                title: plg.title,
                                width: Math.max(vp.w - 40, 896),
                                height: Math.max(vp.h - 40, 707),
                                size: "mce-modal-landscape-full",
                                addver: !1,
                                buttons: buttons
                            }), Joomla && Joomla.Modal && Joomla.Modal.setCurrent(ed.windowManager)), 
                            !0) : plg.onclick ? (new Function(plg.onclick)(), !0) : void 0;
                        }
                    });
                }), function() {}), SBoxClose = (window.jModalClose && (jModalCloseCore = window.jModalClose), 
                window.jModalClose = function() {
                    var wm = ed.windowManager;
                    return wm.count ? wm.close() : jModalCloseCore();
                }, function() {});
                window.SqueezeBox ? SBoxClose = window.SqueezeBox.close : window.SqueezeBox = {}, 
                window.SqueezeBox.close = function() {
                    var wm = ed.windowManager;
                    return wm.count ? wm.close() : SBoxClose();
                };
            }), ed.onRemove.add(function() {
                ctrl.destroy();
            }), ctrl) : null;
        };
    });
}();