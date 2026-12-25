/* jce - 3.0.8 | 2026-12-14 | https://www.joomlacontenteditor.net | Source: https://github.com/widgetfactory/jce | Copyright (C) 2006 - 2026 Ryan Demmer. All rights reserved | GNU/GPL Version 2 or later - http://www.gnu.org/licenses/gpl-2.0.html */
!function() {
    "use strict";
    var DOM = ibis.DOM;
    ibis.each, ibis.PluginManager.add("clipboard", function(ed, url) {
        var pasteText = ed.getParam("clipboard_paste_text", 1), pasteHtml = ed.getParam("clipboard_paste_html", 1), plainTextMode = !0 === ed.settings.paste_plain_text;
        function setPlainTextMode(state) {
            plainTextMode = !!(state = pasteHtml ? state : !0), ed.settings.paste_plain_text = plainTextMode, 
            ed.controlManager.setActive("pastetext", plainTextMode);
        }
        ed.onInit.add(function() {
            setPlainTextMode(plainTextMode), ed.plugins.contextmenu && ed.plugins.contextmenu.onContextMenu.add(function(th, m, e) {
                var c = ed.selection.isCollapsed();
                ed.getParam("clipboard_cut", 1) && m.add({
                    title: "advanced.cut_desc",
                    icon: "cut",
                    cmd: "Cut"
                }).setDisabled(c), ed.getParam("clipboard_copy", 1) && m.add({
                    title: "advanced.copy_desc",
                    icon: "copy",
                    cmd: "Copy"
                }).setDisabled(c), pasteHtml && m.add({
                    title: "clipboard.paste_desc",
                    icon: "paste",
                    onclick: function() {
                        ed.execCommand("mcePaste", !0);
                    }
                }), pasteText && m.add({
                    title: "clipboard.paste_text_desc",
                    icon: "pastetext",
                    onclick: function() {
                        ed.execCommand("mceTogglePlainTextPaste");
                    }
                }).setSelected(plainTextMode);
            });
        });
        var FakeClipboard = ibis.clipboard.FakeClipboard, internalMark = /<!--\s*x-ibis\/html\s*-->/;
        function pasteAlert() {
            var msg = (msg = ed.getLang("clipboard.paste_no_support", "The clipboard could not be read. Please use %s+V on your keyboard to paste.")).replace(/%s/g, ibis.isMac ? "CMD" : "CTRL");
            plainTextMode && (msg += " " + ed.getLang("clipboard.paste_text_mode_on", "Plain text mode is on.")), 
            ed.windowManager.alert(msg);
        }
        var reading = !1;
        function getItemText(item, type) {
            return -1 === item.types.indexOf(type) ? Promise.resolve("") : item.getType(type).then(function(blob) {
                return blob.text();
            });
        }
        ed.addCommand("mcePaste", function(ui) {
            if (ui && FakeClipboard.hasData()) ed.execCommand("mcePasteFakeClipboard", !1, {
                isPlainText: plainTextMode
            }); else if (!function() {
                var doc = ed.getDoc();
                ed.focus();
                try {
                    return doc.execCommand("Paste", !1, null), doc.queryCommandSupported("paste") && doc.queryCommandEnabled("paste");
                } catch (e) {}
            }()) return (ui = navigator.clipboard) && (ui.read || ui.readText) ? reading ? void 0 : (reading = !0, 
            void function() {
                var clipboard = navigator.clipboard;
                return clipboard.read ? clipboard.read({
                    unsanitized: [ "text/html" ]
                }).then(function(items) {
                    items = items[0];
                    return items ? Promise.all([ getItemText(items, "text/html"), getItemText(items, "text/plain") ]).then(function(values) {
                        return {
                            html: values[0],
                            text: values[1]
                        };
                    }) : {};
                }) : clipboard.readText().then(function(text) {
                    return {
                        text: text
                    };
                });
            }().then(function(data) {
                reading = !1;
                try {
                    !function(data) {
                        var internal, html = data.html || "", data = data.text || "";
                        return (html || data) && (ed.focus(), html ? (internal = internalMark.test(html), 
                        html = {
                            content: html.replace(internalMark, ""),
                            internal: internal
                        }, plainTextMode && !internal && data && (html.text = data), 
                        ed.execCommand("mceInsertClipboardContent", !1, html)) : ed.execCommand("mceInsertClipboardContent", !1, {
                            text: data
                        }), 1);
                    }(data) && pasteAlert();
                } catch (e) {
                    window.console && console.error(e);
                }
            }, function() {
                reading = !1, pasteAlert();
            })) : void pasteAlert();
        }), ed.addCommand("mcePasteText", function(ui) {
            if (!ui || !FakeClipboard.hasData()) return function(ed) {
                var msg = (msg = ed.getLang("clipboard.paste_dlg_title", "Use %s+V on your keyboard to paste text into the window.")).replace(/%s/g, ibis.isMac ? "CMD" : "CTRL"), title = ed.getLang("clipboard.paste_text_desc"), ctrl = '<textarea id="' + ed.id + '_paste_content" dir="ltr" wrap="soft" rows="14"></textarea>', msg = '<div class="mceModalRow mceModalStack">   <label for="' + ed.id + '_paste_content">' + msg + '</label></div><div class="mceModalRow">   <div class="mceModalControl">' + ctrl + "</div></div>";
                ed.windowManager.open({
                    title: title,
                    content: msg,
                    size: "mce-modal-portrait-xlarge",
                    open: function() {
                        var inp = DOM.get(ed.id + "_paste_content");
                        window.setTimeout(function() {
                            inp.focus();
                        }, 0);
                    },
                    buttons: [ {
                        title: ed.getLang("cancel", "Cancel"),
                        id: "cancel"
                    }, {
                        title: ed.getLang("insert", "Insert"),
                        id: "insert",
                        onsubmit: function(e) {
                            var inp = DOM.get(ed.id + "_paste_content"), data = {};
                            data.text = inp.value, ed.execCommand("mceInsertClipboardContent", !1, data);
                        },
                        classes: "primary"
                    } ]
                });
            }(ed);
            ed.execCommand("mcePasteFakeClipboard", !1, {
                isPlainText: !0
            });
        }), ed.addCommand("mceTogglePlainTextPaste", function() {
            setPlainTextMode(!plainTextMode);
        }), ed.addQueryStateHandler("mceTogglePlainTextPaste", function() {
            return plainTextMode;
        }), pasteHtml && ed.addButton("paste", {
            title: "clipboard.paste_desc",
            cmd: "mcePaste",
            ui: !0
        }), pasteText && ed.addButton("pastetext", {
            title: "clipboard.paste_text_desc",
            onclick: function(e) {
                e && (e.ctrlKey || e.metaKey) ? ed.execCommand("mcePasteText", !0) : ed.execCommand("mceTogglePlainTextPaste");
            }
        }), ed.getParam("clipboard_cut", 1) && ed.addButton("cut", {
            title: "advanced.cut_desc",
            cmd: "Cut",
            icon: "cut"
        }), ed.getParam("clipboard_copy", 1) && ed.addButton("copy", {
            title: "advanced.copy_desc",
            cmd: "Copy",
            icon: "copy"
        });
    });
}();