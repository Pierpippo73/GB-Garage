/* jce - 3.0.8 | 2026-12-14 | https://www.joomlacontenteditor.net | Source: https://github.com/widgetfactory/jce | Copyright (C) 2006 - 2026 Ryan Demmer. All rights reserved | GNU/GPL Version 2 or later - http://www.gnu.org/licenses/gpl-2.0.html */
!function() {
    "use strict";
    var each$5 = ibis.each, extend$1 = ibis.extend;
    function getSpanVal(td, name) {
        return parseInt(td.getAttribute(name) || 1, 10);
    }
    function TableGrid(table, dom, selection, settings) {
        var grid, startPos, endPos, selectedCell, gridWidth, maxX, maxY;
        function cloneNode(node, children) {
            return (node = node.cloneNode(children)).removeAttribute("id"), node;
        }
        function buildGrid() {
            var startY = 0;
            grid = [], gridWidth = 0, each$5([ "thead", "tbody", "tfoot" ], function(part) {
                var rows = dom.select("> " + part + " tr", table);
                each$5(rows, function(tr, y) {
                    y += startY, each$5(Array.from(tr.cells), function(td, x) {
                        var x2, y2, rowspan, colspan;
                        if (grid[y]) for (;grid[y][x]; ) x++;
                        for (rowspan = getSpanVal(td, "rowspan"), colspan = getSpanVal(td, "colspan"), 
                        y2 = y; y2 < y + rowspan; y2++) for (grid[y2] || (grid[y2] = []), 
                        x2 = x; x2 < x + colspan; x2++) grid[y2][x2] = {
                            part: part,
                            real: y2 == y && x2 == x,
                            elm: td,
                            rowspan: rowspan,
                            colspan: colspan
                        };
                        gridWidth = Math.max(gridWidth, x + 1);
                    });
                }), startY += rows.length;
            });
        }
        function getCell(x, y) {
            y = grid[y];
            if (y) return y[x];
        }
        function setSpanVal(td, name, val) {
            td && (1 === (val = parseInt(val, 10)) ? td.removeAttribute(name, 1) : td.setAttribute(name, val, 1));
        }
        function isCellSelected(cell) {
            return cell && (dom.hasClass(cell.elm, "mceSelected") || cell == selectedCell);
        }
        function getSelectedRows() {
            var rows = [];
            return each$5(table.rows, function(row) {
                each$5(row.cells, function(cell) {
                    if (dom.hasClass(cell, "mceSelected") || cell == selectedCell.elm) return rows.push(row), 
                    !1;
                });
            }), rows;
        }
        function cloneCell(cell) {
            var formatNode, cloneFormats = {};
            return settings.table_clone_elements && (cloneFormats = ibis.makeMap((settings.table_clone_elements || "strong em b i span font h1 h2 h3 h4 h5 h6 p div").toUpperCase(), /[ ,]/)), 
            ibis.walk(cell, function(node) {
                var curNode;
                if (3 == node.nodeType) return each$5(dom.getParents(node.parentNode, null, cell).reverse(), function(node) {
                    cloneFormats[node.nodeName] && (node = cloneNode(node, !1), 
                    formatNode ? curNode && curNode.appendChild(node) : formatNode = curNode = node, 
                    curNode = node);
                }), curNode && (curNode.innerHTML = '<br data-mce-bogus="1" />'), 
                !1;
            }, "childNodes"), setSpanVal(cell = cloneNode(cell, !1), "rowSpan", 1), 
            setSpanVal(cell, "colSpan", 1), formatNode ? cell.appendChild(formatNode) : cell.innerHTML = '<br data-mce-bogus="1" />', 
            cell;
        }
        function cleanup() {
            var rng = dom.createRng();
            buildGrid(), each$5(dom.select("tr", table), function(tr, y) {
                var isSpanned;
                0 == tr.cells.length && (isSpanned = !1, grid[y] && each$5(grid[y], function(cell) {
                    if (cell && !cell.real) return !(isSpanned = !0);
                }), isSpanned || dom.remove(tr));
            }), 0 == dom.select("tr", table).length ? (rng.setStartAfter(table), 
            rng.setEndAfter(table), selection.setRng(rng), dom.remove(table)) : (each$5(dom.select("thead,tbody,tfoot", table), function(part) {
                0 == part.rows.length && dom.remove(part);
            }), buildGrid(), startPos && (rng = grid[Math.min(grid.length - 1, startPos.y)]) && (selection.select(rng[Math.min(rng.length - 1, startPos.x)].elm, !0), 
            selection.collapse(!0)));
        }
        function fillLeftDown(x, y, rows, cols) {
            for (var x2, c, cell, tr = grid[y][x].elm.parentNode, r = 1; r <= rows; r++) if (tr = dom.getNext(tr, "tr")) {
                for (x2 = x; 0 <= x2; x2--) if ((cell = grid[y + r][x2].elm).parentNode == tr) {
                    for (c = 1; c <= cols; c++) dom.insertAfter(cloneCell(cell), cell);
                    break;
                }
                if (-1 == x2) for (c = 1; c <= cols; c++) 0 < tr.cells.length ? tr.insertBefore(cloneCell(tr.cells[0]), tr.cells[0]) : tr.appendChild(cloneCell(cell));
            }
        }
        function split() {
            each$5(grid, function(row, y) {
                each$5(row, function(cell, x) {
                    var colSpan, rowSpan, i;
                    if (isCellSelected(cell) && (colSpan = getSpanVal(cell = cell.elm, "colspan"), 
                    rowSpan = getSpanVal(cell, "rowspan"), 1 < colSpan || 1 < rowSpan)) {
                        for (setSpanVal(cell, "rowSpan", 1), setSpanVal(cell, "colSpan", 1), 
                        i = 0; i < colSpan - 1; i++) dom.insertAfter(cloneCell(cell), cell);
                        fillLeftDown(x, y, rowSpan - 1, colSpan);
                    }
                });
            });
        }
        function getPos(target) {
            var pos;
            return each$5(grid, function(row, y) {
                return each$5(row, function(cell, x) {
                    if (cell.elm == target) return !(pos = {
                        x: x,
                        y: y
                    });
                }), !pos;
            }), pos;
        }
        buildGrid(), (selectedCell = dom.getParent(selection.getStart(), "th,td")) && (startPos = getPos(selectedCell), 
        selectedCell = startPos ? (maxX = maxY = 0, each$5(grid, function(row, y) {
            each$5(row, function(cell, x) {
                var colSpan;
                isCellSelected(cell) && (cell = grid[y][x], maxX < x && (maxX = x), 
                maxY < y && (maxY = y), cell.real) && (colSpan = cell.colspan - 1, 
                cell = cell.rowspan - 1, colSpan && maxX < x + colSpan && (maxX = x + colSpan), 
                cell) && maxY < y + cell && (maxY = y + cell);
            });
        }), endPos = {
            x: maxX,
            y: maxY
        }, getCell(startPos.x, startPos.y)) : null), extend$1(this, {
            deleteTable: function() {
                var rng = dom.createRng();
                rng.setStartAfter(table), rng.setEndAfter(table), selection.setRng(rng), 
                dom.remove(table);
            },
            split: split,
            merge: function(cell, cols, rows) {
                var startX, endX, endY, x, y, startCell, children, count, pos;
                if (cell) {
                    if (!(pos = getPos(cell))) return;
                    endX = (startX = pos.x) + (cols - 1), endY = (pos = pos.y) + (rows - 1);
                } else {
                    if (startPos = endPos = null, each$5(grid, function(row, y) {
                        each$5(row, function(cell, x) {
                            isCellSelected(cell) && (startPos = startPos || {
                                x: x,
                                y: y
                            }, endPos = {
                                x: x,
                                y: y
                            });
                        });
                    }), !startPos || !endPos) return;
                    startX = startPos.x, pos = startPos.y, endX = endPos.x, endY = endPos.y;
                }
                if (startCell = getCell(startX, pos), cols = getCell(endX, endY), 
                startCell && cols && startCell.part == cols.part) {
                    for (split(), buildGrid(), setSpanVal(startCell = getCell(startX, pos).elm, "colSpan", endX - startX + 1), 
                    setSpanVal(startCell, "rowSpan", endY - pos + 1), y = pos; y <= endY; y++) for (x = startX; x <= endX; x++) grid[y] && grid[y][x] && (cell = grid[y][x].elm) != startCell && (children = ibis.grep(cell.childNodes), 
                    each$5(children, function(node) {
                        startCell.appendChild(node);
                    }), children.length && (children = ibis.grep(startCell.childNodes), 
                    count = 0, each$5(children, function(node) {
                        "BR" == node.nodeName && dom.getAttrib(node, "data-mce-bogus") && count++ < children.length - 1 && startCell.removeChild(node);
                    })), dom.remove(cell));
                    cleanup();
                }
            },
            insertRow: function(before) {
                var posY, cell, lastCell, lastExpandedCell, x, rowElm, newRow, otherCell, rowSpan;
                if (each$5(grid, function(row, y) {
                    if (each$5(row, function(cell, x) {
                        if (isCellSelected(cell) && (cell = cell.elm, rowElm = cell.parentNode, 
                        newRow = cloneNode(rowElm, !1), posY = y, before)) return !1;
                    }), before) return !posY;
                }), void 0 !== posY && gridWidth) {
                    for (x = 0; x < gridWidth; x++) if (grid[posY] && grid[posY][x] && (cell = grid[posY][x].elm) != lastCell) {
                        if (lastCell = cell, before) {
                            if (0 < posY && grid[posY - 1][x] && 1 < (rowSpan = getSpanVal(otherCell = grid[posY - 1][x].elm, "rowSpan"))) {
                                otherCell != lastExpandedCell && (setSpanVal(otherCell, "rowSpan", rowSpan + 1), 
                                lastExpandedCell = otherCell);
                                continue;
                            }
                        } else if (1 < (rowSpan = getSpanVal(cell, "rowspan"))) {
                            setSpanVal(cell, "rowSpan", rowSpan + 1);
                            continue;
                        }
                        setSpanVal(otherCell = cloneCell(cell), "colSpan", cell.colSpan), 
                        newRow.appendChild(otherCell);
                    }
                    newRow.hasChildNodes() && (before ? rowElm.parentNode.insertBefore(newRow, rowElm) : dom.insertAfter(newRow, rowElm));
                }
            },
            insertCol: function(before) {
                var posX, lastCell;
                each$5(grid, function(row, y) {
                    if (each$5(row, function(cell, x) {
                        if (isCellSelected(cell) && (posX = x, before)) return !1;
                    }), before) return !posX;
                }), each$5(grid, function(row, y) {
                    var rowSpan, colSpan;
                    row[posX] && (row = row[posX].elm) != lastCell && (colSpan = getSpanVal(row, "colspan"), 
                    rowSpan = getSpanVal(row, "rowspan"), 1 == colSpan ? (before ? row.parentNode.insertBefore(cloneCell(row), row) : dom.insertAfter(cloneCell(row), row), 
                    fillLeftDown(posX, y, rowSpan - 1, colSpan)) : getSpanVal(row, "colSpan", row.colSpan), 
                    lastCell = row);
                });
            },
            deleteCols: function() {
                var cols = [];
                each$5(grid, function(row, y) {
                    each$5(row, function(cell, x) {
                        isCellSelected(cell) && -1 === ibis.inArray(cols, x) && (each$5(grid, function(row) {
                            var colSpan;
                            row[x] && (1 < (colSpan = getSpanVal(row = row[x].elm, "colSpan")) ? setSpanVal(row, "colSpan", colSpan - 1) : dom.remove(row));
                        }), cols.push(x));
                    });
                }), cleanup();
            },
            deleteRows: function() {
                var rows;
                rows = getSelectedRows(), each$5(rows.reverse(), function(tr) {
                    !function(tr) {
                        var pos, lastCell;
                        each$5(tr.cells, function(cell) {
                            var rowSpan = getSpanVal(cell, "rowSpan");
                            1 < rowSpan && (setSpanVal(cell, "rowSpan", rowSpan - 1), 
                            fillLeftDown((pos = getPos(cell)).x, pos.y, 1, 1));
                        }), pos = getPos(tr.cells[0]), each$5(grid[pos.y], function(cell) {
                            var rowSpan;
                            (cell = cell.elm) != lastCell && ((rowSpan = getSpanVal(cell, "rowSpan")) <= 1 ? dom.remove(cell) : setSpanVal(cell, "rowSpan", rowSpan - 1), 
                            lastCell = cell);
                        });
                    }(tr);
                }), cleanup();
            },
            cutRows: function() {
                var rows = getSelectedRows();
                return dom.remove(rows), cleanup(), rows;
            },
            copyRows: function() {
                var rows = getSelectedRows();
                return each$5(rows, function(row, i) {
                    rows[i] = cloneNode(row, !0);
                }), rows;
            },
            pasteRows: function(rows, before) {
                var selectedRows, targetRow, targetCellCount;
                rows && (selectedRows = getSelectedRows(), targetRow = selectedRows[before ? 0 : selectedRows.length - 1], 
                targetCellCount = targetRow.cells.length, each$5(grid, function(row) {
                    var match;
                    if (targetCellCount = 0, each$5(row, function(cell, x) {
                        cell.real && (targetCellCount += cell.colspan), cell.elm.parentNode == targetRow && (match = 1);
                    }), match) return !1;
                }), before || rows.reverse(), each$5(rows, function(row) {
                    for (var cell, cellCount = row.cells.length, i = 0; i < cellCount; i++) setSpanVal(cell = row.cells[i], "colSpan", 1), 
                    setSpanVal(cell, "rowSpan", 1);
                    for (i = cellCount; i < targetCellCount; i++) row.appendChild(cloneCell(row.cells[cellCount - 1]));
                    for (i = targetCellCount; i < cellCount; i++) dom.remove(row.cells[i]);
                    before ? targetRow.parentNode.insertBefore(row, targetRow) : dom.insertAfter(row, targetRow);
                }), dom.removeClass(dom.select("td.mceSelected,th.mceSelected"), "mceSelected"));
            },
            getPos: getPos,
            setStartCell: function(cell) {
                startPos = getPos(cell);
            },
            setEndCell: function(cell) {
                var colSpan;
                if (endPos = getPos(cell), startPos && endPos) {
                    for (var endX, endY, startX = Math.min(startPos.x, endPos.x), startY = Math.min(startPos.y, endPos.y), maxX = endX = Math.max(startPos.x, endPos.x), maxY = endY = Math.max(startPos.y, endPos.y), y = startY; y <= maxY; y++) (cell = grid[y][startX]).real || startX - (cell.colspan - 1) < startX && (startX -= cell.colspan - 1);
                    for (var x = startX; x <= maxX; x++) (cell = grid[startY][x]).real || startY - (cell.rowspan - 1) < startY && (startY -= cell.rowspan - 1);
                    for (y = startY; y <= endY; y++) for (x = startX; x <= endX; x++) (cell = grid[y][x]).real && ((colSpan = cell.colspan - 1) && maxX < x + colSpan && (maxX = x + colSpan), 
                    colSpan = cell.rowspan - 1) && maxY < y + colSpan && (maxY = y + colSpan);
                    for (dom.removeClass(dom.select("td.mceSelected,th.mceSelected"), "mceSelected"), 
                    y = startY; y <= maxY; y++) for (x = startX; x <= maxX; x++) grid[y][x] && dom.addClass(grid[y][x].elm, "mceSelected");
                }
            },
            moveRelIdx: function(cellElm, delta) {
                var cell, pos = getPos(cellElm), index = pos.y * gridWidth + pos.x;
                do {
                    if (!(cell = getCell((index += delta) % gridWidth, Math.floor(index / gridWidth)))) break;
                    if (cell.elm != cellElm) return selection.select(cell.elm, !0), 
                    dom.isEmpty(cell.elm) && selection.collapse(!0), !0;
                } while (cell.elm == cellElm);
                return !1;
            },
            refresh: buildGrid
        });
    }
    var each$4 = ibis.each;
    function updateCells(ed, data) {
        var elm = ed.selection.getStart(), tdElm = ed.dom.getParent(elm, "td,th"), elm = ed.dom.getParent(elm, "table"), cells = ed.dom.select("td.mceSelected,th.mceSelected", elm);
        cells.length || ("row" === data.action ? cells = Array.prototype.slice.call(tdElm.parentNode.cells) : "table" === data.action ? each$4(elm.rows, function(tr) {
            cells = cells.concat(Array.prototype.slice.call(tr.cells));
        }) : cells.push(tdElm)), each$4(cells, function(td) {
            var existingStyle, cellData = data;
            1 < cells.length && data.style && (existingStyle = ed.dom.parseStyle(ed.dom.getAttrib(td, "style")), 
            cellData = Object.assign({}, data, {
                style: ed.dom.serializeStyle(Object.assign(existingStyle, ed.dom.parseStyle(data.style)))
            })), function(ed, td, data) {
                var doc = ed.getDoc(), curCellType = td.nodeName.toLowerCase();
                if (ed.dom.setAttrib(td, "style", data.style), ed.dom.setAttrib(td, "class", data.class), 
                curCellType != data.celltype) {
                    for (var newCell = doc.createElement(data.celltype), c = 0; c < td.childNodes.length; c++) newCell.appendChild(td.childNodes[c].cloneNode(1));
                    for (var a = 0; a < td.attributes.length; a++) ed.dom.setAttrib(newCell, td.attributes[a].name, ed.dom.getAttrib(td, td.attributes[a].name));
                    td.parentNode.replaceChild(newCell, td), td = newCell;
                }
            }(ed, td, cellData);
        }), ed.addVisual(), ed.nodeChanged(), ed.undoManager.add();
    }
    function updateRows(ed, data) {
        var dom = ed.dom, trElm = dom.getParent(ed.selection.getStart(), "tr"), tableElm = dom.getParent(ed.selection.getStart(), "table"), rows = [], selectedCells = dom.select("td.mceSelected,th.mceSelected", trElm), action = data.action || "current";
        selectedCells.length ? (data.skip_parent = !0, each$4(tableElm.rows, function(tr) {
            for (var i = 0; i < tr.cells.length; i++) if (dom.hasClass(tr.cells[i], "mceSelected")) return void rows.push(tr);
        })) : "current" === action ? rows.push(trElm) : ("all" !== action && (data.skip_parent = !0), 
        each$4(Array.prototype.slice.call(tableElm.rows), function(tr, i) {
            ("all" === action || "odd" === action && i % 2 == 0 || "even" === action && i % 2 != 0) && rows.push(tr);
        })), each$4(rows, function(tr) {
            var existingStyle, rowData = data;
            1 < rows.length && data.style && (existingStyle = dom.parseStyle(dom.getAttrib(tr, "style")), 
            rowData = Object.assign({}, data, {
                style: dom.serializeStyle(Object.assign(existingStyle, dom.parseStyle(data.style)))
            })), function(ed, tr, data) {
                var dom = ed.dom, doc = ed.getDoc(), curRowType = tr.parentNode.nodeName.toLowerCase(), rowtype = data.rowtype;
                if ((rows = dom.getParent(ed.selection.getStart(), "table").rows).length || rows.push(tr), 
                dom.setAttrib(tr, "style", data.style), dom.setAttrib(tr, "class", data.class), 
                curRowType != rowtype && !data.skip_parent) {
                    for (var rows = tr.cloneNode(1), theTable = dom.getParent(tr, "table"), dest = rowtype, newParent = null, i = 0; i < theTable.childNodes.length; i++) theTable.childNodes[i].nodeName.toLowerCase() == dest && (newParent = theTable.childNodes[i]);
                    null == newParent && (newParent = doc.createElement(dest), "thead" == dest ? "CAPTION" == theTable.firstChild.nodeName ? ed.dom.insertAfter(newParent, theTable.firstChild) : theTable.insertBefore(newParent, theTable.firstChild) : theTable.appendChild(newParent)), 
                    newParent.appendChild(rows), tr.parentNode.removeChild(tr);
                    curRowType = ed.dom.select("td", tr = rows);
                    each$4(curRowType, function(cell) {
                        ed.dom.rename(cell, "th");
                    });
                }
            }(ed, tr, rowData);
        }), ed.addVisual(), ed.nodeChanged(), ed.undoManager.add();
    }
    function insertTableHtml(ed, tableHtml) {
        var patt;
        ed.settings.fix_table_elements ? (patt = "", ed.focus(), ed.selection.setContent('<br class="_mce_marker" />'), 
        ibis.each("h1,h2,h3,h4,h5,h6,p".split(","), function(n) {
            patt && (patt += ","), patt += n + " ._mce_marker";
        }), each$4(ed.dom.select(patt), function(n) {
            ed.dom.split(ed.dom.getParent(n, "h1,h2,h3,h4,h5,h6,p"), n);
        }), ed.dom.setOuterHTML(ed.dom.select("br._mce_marker")[0], tableHtml)) : ed.execCommand("mceInsertContent", !1, tableHtml);
    }
    var languageValues = {
        Afrikaans: "af",
        Albanian: "sq",
        "Arabic (Algeria)": "ar-DZ",
        "Arabic (Bahrain)": "ar-BH",
        "Arabic (Egypt)": "ar-EG",
        "Arabic (Iraq)": "ar-IQ",
        "Arabic (Jordan)": "ar-JO",
        "Arabic (Kuwait)": "ar-KW",
        "Arabic (Lebanon)": "ar-LB",
        "Arabic (Libya)": "ar-LY",
        "Arabic (Morocco)": "ar-MA",
        "Arabic (Oman)": "ar-OM",
        "Arabic (Qatar)": "ar-QA",
        "Arabic (Saudi Arabia)": "ar-SA",
        "Arabic (Syria)": "ar-SY",
        "Arabic (Tunisia)": "ar-TN",
        "Arabic (U.A.E.)": "ar-AE",
        "Arabic (Yemen)": "ar-YE",
        Basque: "eu",
        Belarusian: "be",
        Bulgarian: "bg",
        Catalan: "ca",
        "Chinese (Hong Kong)": "zh-HK",
        "Chinese (PRC)": "zh-CN",
        "Chinese (Singapore)": "zh-SG",
        "Chinese (Taiwan)": "zh-TW",
        Croatian: "hr",
        Czech: "cs",
        Danish: "da",
        "Dutch (Belgium)": "nl-BE",
        "Dutch (Standard)": "nl",
        English: "en",
        "English (Australia)": "en-AU",
        "English (Belize)": "en-BZ",
        "English (Canada)": "en-CA",
        "English (Ireland)": "en-IE",
        "English (Jamaica)": "en-JM",
        "English (New Zealand)": "en-NZ",
        "English (South Africa)": "en-ZA",
        "English (Trinidad)": "en-TT",
        "English (United Kingdom)": "en-GB",
        "English (United States)": "en-US",
        Estonian: "et",
        Faeroese: "fo",
        Farsi: "fa",
        Finnish: "fi",
        "French (Belgium)": "fr-BE",
        "French (Canada)": "fr-CA",
        "French (Luxembourg)": "fr-LU",
        "French (Standard)": "fr",
        "French (Switzerland)": "fr-CH",
        "Gaelic (Scotland)": "gd",
        "German (Austria)": "de-AT",
        "German (Liechtenstein)": "de-LI",
        "German (Luxembourg)": "de-LU",
        "German (Standard)": "de",
        "German (Switzerland)": "de-CH",
        Greek: "el",
        Hebrew: "he",
        Hindi: "hi",
        Hungarian: "hu",
        Icelandic: "is",
        Indonesian: "id",
        Irish: "ga",
        "Italian (Standard)": "it",
        "Italian (Switzerland)": "it-CH",
        Japanese: "ja",
        Korean: "ko",
        "Korean (Johab)": "ko",
        Kurdish: "ku",
        Latvian: "lv",
        Lithuanian: "lt",
        "Macedonian (FYROM)": "mk",
        Malayalam: "ml",
        Malaysian: "ms",
        Maltese: "mt",
        Norwegian: "no",
        "Norwegian (Bokm\xe5l)": "nb",
        "Norwegian (Nynorsk)": "nn",
        Polish: "pl",
        "Portuguese (Brazil)": "pt-BR",
        "Portuguese (Portugal)": "pt",
        Punjabi: "pa",
        "Rhaeto-Romanic": "rm",
        Romanian: "ro",
        "Romanian (Republic of Moldova)": "ro-MD",
        Russian: "ru",
        "Russian (Republic of Moldova)": "ru-MD",
        Serbian: "sr",
        Slovak: "sk",
        Slovenian: "sl",
        Sorbian: "sb",
        "Spanish (Argentina)": "es-AR",
        "Spanish (Bolivia)": "es-BO",
        "Spanish (Chile)": "es-CL",
        "Spanish (Colombia)": "es-CO",
        "Spanish (Costa Rica)": "es-CR",
        "Spanish (Dominican Republic)": "es-DO",
        "Spanish (Ecuador)": "es-EC",
        "Spanish (El Salvador)": "es-SV",
        "Spanish (Guatemala)": "es-GT",
        "Spanish (Honduras)": "es-HN",
        "Spanish (Mexico)": "es-MX",
        "Spanish (Nicaragua)": "es-NI",
        "Spanish (Panama)": "es-PA",
        "Spanish (Paraguay)": "es-PY",
        "Spanish (Peru)": "es-PE",
        "Spanish (Puerto Rico)": "es-PR",
        "Spanish (Spain)": "es",
        "Spanish (Uruguay)": "es-UY",
        "Spanish (Venezuela)": "es-VE",
        Swedish: "sv",
        "Swedish (Finland)": "sv-FI",
        Thai: "th",
        Tsonga: "ts",
        Tswana: "tn",
        Turkish: "tr",
        Ukrainian: "ua",
        Urdu: "ur",
        Venda: "ve",
        Vietnamese: "vi",
        Welsh: "cy",
        Xhosa: "xh",
        Yiddish: "ji",
        Zulu: "zu"
    }, each$3 = (ibis.DOM, ibis.each);
    function createIdCtrl(cm, prefix, ed, value) {
        return cm.createTextBox(prefix + "_id", {
            label: ed.getLang("table.id", "ID"),
            name: "id",
            value: value || ""
        });
    }
    function createStyleCtrl(cm, prefix, ed, value) {
        return cm.createTextBox(prefix + "_style", {
            label: ed.getLang("table.style", "Style"),
            name: "style",
            value: value || ""
        });
    }
    function createLangListCtrl(cm, prefix, ed) {
        var ctrl = cm.createListBox(prefix + "_lang", {
            label: ed.getLang("attributes.label_lang", "Language"),
            onselect: function() {},
            name: "lang",
            filter: !0
        });
        return ctrl.add("--", ""), each$3(languageValues, function(value, name) {
            ctrl.add(name, value);
        }), ctrl;
    }
    function createDirListCtrl(cm, prefix, ed) {
        var ctrl = cm.createListBox(prefix + "_dir", {
            label: ed.getLang("attributes.label_dir", "Text Direction"),
            onselect: function() {},
            name: "dir"
        });
        return ctrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), each$3([ "ltr", "rtl" ], function(value) {
            ctrl.add(ed.getLang("attributes.label_dir_" + value, value), value);
        }), ctrl;
    }
    function createClassesCtrl(cm, prefix, ed) {
        return cm.createStylesBox(prefix + "_classes", {
            label: ed.getLang("table.classes", "Classes"),
            onselect: function() {},
            name: "classes",
            styles: ed.getParam("table_classes_custom", [])
        });
    }
    function createAlignCtrl(cm, prefix, ed) {
        var ctrl = cm.createListBox(prefix + "_align", {
            label: ed.getLang("table.align", "Alignment"),
            name: "align",
            onselect: function() {}
        });
        return ctrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), each$3([ "left", "center", "right" ], function(value) {
            ctrl.add(ed.getLang("table.align_" + value, value.charAt(0).toUpperCase() + value.slice(1)), value);
        }), ctrl;
    }
    function createBackgroundColorCtrl(cm, prefix, ed, value) {
        var ctrl = cm.createTextBox(prefix + "_background_color", {
            label: ed.getLang("table.background_color", "Background Color"),
            name: "background_color",
            value: value || "",
            subtype: "color",
            colorpicker: function() {
                var current = this.value();
                ed.settings.color_picker_callback(function(color) {
                    ctrl.value(color);
                }, current);
            }
        });
        return ctrl;
    }
    function createBorderCtrl(cm, prefix, ed) {
        return cm.createBorderBox(prefix + "_border", {
            label: ed.getLang("table.border", "Border"),
            name: "border",
            class: "mceBorderBox",
            value: ""
        });
    }
    function createBackgroundImageCtrl(cm, prefix, ed) {
        var ctrl = cm.createUrlBox(prefix + "_background_image", {
            label: ed.getLang("table.background_image", "Background Image"),
            name: "background_image",
            value: "",
            clear: !0,
            picker: !0,
            picker_label: "browse",
            picker_icon: "image",
            onpick: function() {
                ed.execCommand("mceFileBrowser", !0, {
                    caller: "table",
                    callback: function(selected, data) {
                        data.length && (ctrl.value(data[0].url), window.setTimeout(function() {
                            ctrl.focus();
                        }, 10));
                    },
                    filter: "images",
                    value: ctrl.value()
                });
            }
        });
        return ctrl;
    }
    var DOM$1 = ibis.DOM, Event$1 = ibis.dom.Event, each$2 = ibis.each, extend = ibis.extend;
    var each$1 = ibis.each, VK$1 = ibis.VK;
    function map(items, fn) {
        for (var out = [], i = 0; i < items.length; i++) out.push(fn(items[i], i));
        return out;
    }
    function ResizeBars(editor) {
        var hoverTable, delayDrop, dragging, blockerElement, dragBar, lastX, lastY, dragHandler, RESIZE_BAR_CLASS = "mce-resize-bar", RESIZE_BAR_ROW_CLASS = "mce-resize-bar-row", RESIZE_BAR_ROW_CURSOR_STYLE = "row-resize", RESIZE_BAR_ROW_DATA_ATTRIBUTE = "data-row", RESIZE_BAR_ROW_DATA_INITIAL_TOP_ATTRIBUTE = "data-initial-top", RESIZE_BAR_COL_CLASS = "mce-resize-bar-col", RESIZE_BAR_COL_CURSOR_STYLE = "col-resize", RESIZE_BAR_COL_DATA_ATTRIBUTE = "data-col", RESIZE_BAR_COL_DATA_INITIAL_LEFT_ATTRIBUTE = "data-initial-left", RESIZE_BAR_THICKNESS = 4, RESIZE_MINIMUM_WIDTH = 10, RESIZE_MINIMUM_HEIGHT = 10, RESIZE_BAR_DRAGGING_CLASS = "mce-resize-bar-dragging", percentageBasedSizeRegex = /(\d+(\.\d+)?%)/, pixelBasedSizeRegex = /px|em/;
        function formatSize(value, unit) {
            return (value = "%" === unit ? Math.round(100 * value) / 100 : Math.round(value)) + unit;
        }
        function getTopEdge(index, row) {
            return {
                index: index,
                y: editor.dom.getPos(row).y
            };
        }
        function getBottomEdge(index, row) {
            return {
                index: index,
                y: editor.dom.getPos(row).y + row.offsetHeight
            };
        }
        function getLeftEdge(index, cell) {
            return {
                index: index,
                x: editor.dom.getPos(cell).x
            };
        }
        function getRightEdge(index, cell) {
            return {
                index: index,
                x: editor.dom.getPos(cell).x + cell.offsetWidth
            };
        }
        function isRtl() {
            return "rtl" === editor.getBody().dir;
        }
        function getBody() {
            return editor.getBody();
        }
        function getInnerEdge(index, cell) {
            return (isRtl() ? getRightEdge : getLeftEdge)(index, cell);
        }
        function getOuterEdge(index, cell) {
            return (isRtl() ? getLeftEdge : getRightEdge)(index, cell);
        }
        function getComputedStyleSize(element, property) {
            return parseInt(editor.dom.getStyle(element, property, !0), 10);
        }
        function findPositions(getInner, getOuter, thingsToMeasure) {
            for (var positions = [], i = 1; i < thingsToMeasure.length; i++) positions.push(getInner(i - 1, thingsToMeasure[i].element));
            return positions.push(getOuter(thingsToMeasure.length - 1, thingsToMeasure[thingsToMeasure.length - 1].element)), 
            positions;
        }
        function clearBars() {
            each$1(editor.dom.select("." + RESIZE_BAR_CLASS, getBody()), function(bar) {
                editor.dom.remove(bar);
            });
        }
        function refreshBars(table) {
            clearBars(), drawBars(table);
        }
        function generateBar(classToAdd, cursor, left, top, height, width, indexAttr, index) {
            classToAdd = {
                "data-mce-bogus": "all",
                class: RESIZE_BAR_CLASS + " " + classToAdd,
                unselectable: "on",
                "data-mce-resize": "false",
                style: "cursor: " + cursor + "; margin: 0; padding: 0; position: absolute; left: " + left + "px; top: " + top + "px; height: " + height + "px; width: " + width + "px; "
            };
            return classToAdd[indexAttr] = index, classToAdd;
        }
        function getSpan(cell, name) {
            return cell.hasAttribute(name) && parseInt(cell.getAttribute(name), 10) || 1;
        }
        function getTableDetails(table) {
            return map(table.rows, function(row) {
                return {
                    element: row,
                    cells: map(row.cells, function(cell) {
                        return {
                            element: cell,
                            rowspan: getSpan(cell, "rowspan"),
                            colspan: getSpan(cell, "colspan")
                        };
                    })
                };
            });
        }
        function getTableGrid(tableDetails) {
            var access = {}, rows = [], maxRows = 0, maxCols = 0;
            return each$1(tableDetails, function(row, rowIndex) {
                var currentRow = [];
                each$1(row.cells, function(cell) {
                    for (var start = 0; void 0 !== access[rowIndex + "," + start]; ) start++;
                    for (var current = {
                        element: cell.element,
                        colspan: cell.colspan,
                        rowspan: cell.rowspan,
                        rowIndex: rowIndex,
                        colIndex: start
                    }, i = 0; i < cell.colspan; i++) for (var j = 0; j < cell.rowspan; j++) {
                        var cr = rowIndex + j, cc = start + i;
                        access[cr + "," + cc] = current, maxRows = Math.max(maxRows, cr + 1), 
                        maxCols = Math.max(maxCols, cc + 1);
                    }
                    currentRow.push(current);
                }), rows.push({
                    element: row.element,
                    cells: currentRow
                });
            }), {
                grid: {
                    maxRows: maxRows,
                    maxCols: maxCols
                },
                getAt: function(rowIndex, colIndex) {
                    return access[rowIndex + "," + colIndex];
                },
                getAllCells: function() {
                    var allCells = [];
                    return each$1(rows, function(row) {
                        allCells = allCells.concat(row.cells);
                    }), allCells;
                },
                getAllRows: function() {
                    return rows;
                }
            };
        }
        function range(start, end) {
            for (var r = [], i = start; i < end; i++) r.push(i);
            return r;
        }
        function decide(getBlock, isSingle, getFallback) {
            for (var singleInBlock, inBlock = getBlock(), i = 0; i < inBlock.length; i++) isSingle(inBlock[i]) && (singleInBlock = inBlock[i]);
            return singleInBlock || getFallback();
        }
        function getColumnBlocks(tableGrid) {
            var rows = range(0, tableGrid.grid.maxRows);
            return map(range(0, tableGrid.grid.maxCols), function(col) {
                return decide(function() {
                    for (var details = [], i = 0; i < rows.length; i++) {
                        var detail = tableGrid.getAt(i, col);
                        detail && detail.colIndex === col && details.push(detail);
                    }
                    return details;
                }, function(detail) {
                    return 1 === detail.colspan;
                }, function() {
                    for (var i = 0; i < rows.length; i++) {
                        var item = tableGrid.getAt(i, col);
                        if (item) return item;
                    }
                    return null;
                });
            });
        }
        function getRowBlocks(tableGrid) {
            var cols = range(0, tableGrid.grid.maxCols);
            return map(range(0, tableGrid.grid.maxRows), function(row) {
                return decide(function() {
                    for (var details = [], i = 0; i < cols.length; i++) {
                        var detail = tableGrid.getAt(row, i);
                        detail && detail.rowIndex === row && details.push(detail);
                    }
                    return details;
                }, function(detail) {
                    return 1 === detail.rowspan;
                }, function() {
                    return tableGrid.getAt(row, 0);
                });
            });
        }
        function drawBars(table) {
            var tableGrid = getTableGrid(getTableDetails(table)), rows = getRowBlocks(tableGrid), tableGrid = getColumnBlocks(tableGrid), tablePosition = editor.dom.getPos(table), rows = 0 < rows.length ? findPositions(getTopEdge, getBottomEdge, rows) : [], tableGrid = 0 < tableGrid.length ? findPositions(getInnerEdge, getOuterEdge, tableGrid) : [];
            !function(rowPositions, tableWidth, tablePosition) {
                each$1(rowPositions, function(rowPosition) {
                    editor.dom.add(getBody(), "div", generateBar(RESIZE_BAR_ROW_CLASS, RESIZE_BAR_ROW_CURSOR_STYLE, tablePosition.x, rowPosition.y - RESIZE_BAR_THICKNESS / 2, RESIZE_BAR_THICKNESS, tableWidth, RESIZE_BAR_ROW_DATA_ATTRIBUTE, rowPosition.index));
                });
            }(rows, table.offsetWidth, tablePosition), function(cellPositions, tableHeight, tablePosition) {
                each$1(cellPositions, function(cellPosition) {
                    editor.dom.add(getBody(), "div", generateBar(RESIZE_BAR_COL_CLASS, RESIZE_BAR_COL_CURSOR_STYLE, cellPosition.x - RESIZE_BAR_THICKNESS / 2, tablePosition.y, tableHeight, RESIZE_BAR_THICKNESS, RESIZE_BAR_COL_DATA_ATTRIBUTE, cellPosition.index));
                });
            }(tableGrid, table.offsetHeight, tablePosition);
        }
        function deduceSize(deducables, index) {
            if (index < 0 || index >= deducables.length - 1) return "";
            var current = deducables[index], next = deducables[index + 1];
            if (current) current = {
                value: current,
                delta: 0
            }; else for (var reversedUpToIndex = deducables.slice(0, index).reverse(), i = 0; i < reversedUpToIndex.length; i++) reversedUpToIndex[i] && (current = {
                value: reversedUpToIndex[i],
                delta: i + 1
            });
            if (next) next = {
                value: next,
                delta: 1
            }; else {
                var rest = deducables.slice(index + 1);
                for (i = 0; i < rest.length; i++) rest[i] && (next = {
                    value: rest[i],
                    delta: i + 1
                });
            }
            return current && next ? Math.abs(next.value - current.value) / (next.delta - current.delta) : "";
        }
        function getStyleOrAttrib(element, property) {
            return editor.dom.getStyle(element, property) || editor.dom.getAttrib(element, property) || editor.dom.getStyle(element, property, !0);
        }
        function isPercentageBasedSize(size) {
            return percentageBasedSizeRegex.test(size);
        }
        function getWidth(element, isPercentageBased, table) {
            var widthString = getStyleOrAttrib(element, "width"), widthNumber = parseInt(widthString, 10);
            return (isPercentageBased && !isPercentageBasedSize(widthString) || !isPercentageBased && !pixelBasedSizeRegex.test(widthString)) && (widthNumber = 0), 
            !isNaN(widthNumber) && 0 < widthNumber ? widthNumber : isPercentageBased ? function(element, table) {
                return getComputedStyleSize(element, "width") / getComputedStyleSize(table, "width") * 100;
            }(element, table) : getComputedStyleSize(element, "width");
        }
        function getPixelHeights(tableGrid) {
            var tableGrid = getRowBlocks(tableGrid), backups = map(tableGrid, function(row) {
                return getTopEdge(row.rowIndex, row.element).y;
            });
            return map(tableGrid, function(row, i) {
                var heightNumber, row = 1 < getSpan(row.element, "rowspan") ? deduceSize(backups, i) : (i = row.element, 
                row = getStyleOrAttrib(i, "height"), heightNumber = parseInt(row, 10), 
                isPercentageBasedSize(row) && (heightNumber = 0), !isNaN(heightNumber) && 0 < heightNumber ? heightNumber : getComputedStyleSize(i, "height"));
                return row || RESIZE_MINIMUM_HEIGHT;
            });
        }
        function determineDeltas(sizes, column, step, min, isPercentageBased) {
            var next, newNext, startZeros, endZeros, result = sizes.slice(0);
            function generateZeros(array) {
                return map(array, function() {
                    return 0;
                });
            }
            return 0 === sizes.length ? [] : 1 === sizes.length ? isPercentageBased ? [ 100 - result[0] ] : [ Math.max(min, result[0] + step) - result[0] ] : 0 <= column && column < sizes.length - 1 ? (next = (isPercentageBased = column) + 1, 
            startZeros = generateZeros(result.slice(0, isPercentageBased)), endZeros = generateZeros(result.slice(next + 1)), 
            (0 <= step ? (newNext = Math.max(min, result[next] - step), startZeros.concat([ step, newNext - result[next] ])) : (newNext = Math.max(min, result[isPercentageBased] + step), 
            startZeros.concat([ newNext - result[isPercentageBased], result[isPercentageBased] - newNext ]))).concat(endZeros)) : column === sizes.length - 1 ? function(index) {
                var startZeros = generateZeros(result.slice(0, index));
                return 0 <= step ? startZeros.concat([ step ]) : startZeros.concat([ Math.max(min, result[index] + step) - result[index] ]);
            }(column) : [];
        }
        function total(start, end, measures) {
            for (var r = 0, i = start; i < end; i++) r += measures[i];
            return r;
        }
        function transact(fn) {
            editor.undoManager.beforeChange(), editor.undoManager.add(), fn(), editor.undoManager.add();
        }
        function adjustWidth(table, delta, index) {
            var tableGrid = getTableGrid(getTableDetails(table)), isLastColumn = index >= tableGrid.grid.maxCols - 1, percentageBased = isPercentageBasedSize(editor.dom.getAttrib(table, "width")) || isPercentageBasedSize(table.style.width), widths = function(tableGrid, isPercentageBased, table) {
                var backups = map(tableGrid = getColumnBlocks(tableGrid), function(col) {
                    return getInnerEdge(col.colIndex, col.element).x;
                });
                return map(tableGrid, function(col, i) {
                    i = 1 < getSpan(col.element, "colspan") ? deduceSize(backups, i) : getWidth(col.element, isPercentageBased, table);
                    return i || RESIZE_MINIMUM_WIDTH;
                });
            }(tableGrid, percentageBased, table), step = percentageBased ? function(table, delta) {
                return delta / getComputedStyleSize(table, "width") * 100;
            }(table, delta) : delta, newSizes = function(tableGrid, widths) {
                return map(tableGrid.getAllCells(), function(cell) {
                    return {
                        element: cell.element,
                        width: total(cell.colIndex, cell.colIndex + cell.colspan, widths),
                        colspan: cell.colspan
                    };
                });
            }(tableGrid, map(determineDeltas(widths, index, step, RESIZE_MINIMUM_WIDTH, percentageBased), function(value, i) {
                return value + widths[i];
            })), unit = percentageBased ? "%" : "px", newTableWidth = percentageBased ? function(table) {
                return getComputedStyleSize(table, "width") / getComputedStyleSize(table.parentNode, "width") * 100;
            }(table) + (isLastColumn ? function(table, delta) {
                return delta / getComputedStyleSize(table.parentNode, "width") * 100;
            }(table, delta) : 0) : getComputedStyleSize(table, "width") + (isLastColumn ? delta : 0);
            transact(function() {
                each$1(newSizes, function(cell) {
                    editor.dom.setStyle(cell.element, "width", formatSize(cell.width, unit)), 
                    editor.dom.setAttrib(cell.element, "width", null);
                }), !isLastColumn && percentageBased || (editor.dom.setStyle(table, "width", formatSize(newTableWidth, unit)), 
                editor.dom.setAttrib(table, "width", null));
            });
        }
        function adjustHeight(table, delta, index) {
            var table = getTableGrid(getTableDetails(table)), newHeights = map(getPixelHeights(table), function(height, i) {
                return i === index ? Math.max(RESIZE_MINIMUM_HEIGHT, height + delta) : height;
            }), newCellSizes = function(tableGrid, heights) {
                return map(tableGrid.getAllCells(), function(cell) {
                    return {
                        element: cell.element,
                        height: total(cell.rowIndex, cell.rowIndex + cell.rowspan, heights),
                        rowspan: cell.rowspan
                    };
                });
            }(table, newHeights), newRowSizes = function(tableGrid, heights) {
                return map(tableGrid.getAllRows(), function(row, i) {
                    return {
                        element: row.element,
                        height: heights[i]
                    };
                });
            }(table, newHeights);
            transact(function() {
                each$1(newRowSizes, function(row) {
                    editor.dom.setStyle(row.element, "height", formatSize(row.height, "px")), 
                    editor.dom.setAttrib(row.element, "height", null);
                }), each$1(newCellSizes, function(cell) {
                    editor.dom.setStyle(cell.element, "height", formatSize(cell.height, "px")), 
                    editor.dom.setAttrib(cell.element, "height", null);
                });
            });
        }
        function cancelDelayedDropEvent() {
            clearTimeout(delayDrop);
        }
        function onBlockerMouseUp() {
            drop();
        }
        function onBlockerMouseMove(e) {
            cancelDelayedDropEvent(), dragging && dragHandler && dragHandler(e);
        }
        function onBlockerMouseOut() {
            delayDrop = setTimeout(drop, 200);
        }
        function drop() {
            var index, newLeft, initialLeft, newTop;
            cancelDelayedDropEvent(), blockerElement && editor.dom.remove(blockerElement), 
            dragging && (editor.dom.removeClass(dragBar, RESIZE_BAR_DRAGGING_CLASS), 
            dragging = !1, isCol(dragBar) ? (initialLeft = parseInt(editor.dom.getAttrib(dragBar, RESIZE_BAR_COL_DATA_INITIAL_LEFT_ATTRIBUTE), 10), 
            newLeft = editor.dom.getPos(dragBar).x, index = parseInt(editor.dom.getAttrib(dragBar, RESIZE_BAR_COL_DATA_ATTRIBUTE), 10), 
            newLeft = Math.round(isRtl() ? initialLeft - newLeft : newLeft - initialLeft), 
            1 <= Math.abs(newLeft) && adjustWidth(hoverTable, newLeft, index)) : isRow(dragBar) && (initialLeft = parseInt(editor.dom.getAttrib(dragBar, RESIZE_BAR_ROW_DATA_INITIAL_TOP_ATTRIBUTE), 10), 
            newTop = editor.dom.getPos(dragBar).y, index = parseInt(editor.dom.getAttrib(dragBar, RESIZE_BAR_ROW_DATA_ATTRIBUTE), 10), 
            newLeft = Math.round(newTop - initialLeft), 1 <= Math.abs(newLeft)) && adjustHeight(hoverTable, newLeft, index), 
            refreshBars(hoverTable), editor.nodeChanged());
        }
        function setupBaseDrag(bar, handler) {
            var blocker;
            blockerElement || ((blocker = editor.getDoc().createElement("div")).setAttribute("style", "margin: 0; padding: 0; position: fixed; left: 0px; top: 0px; height: 100%; width: 100%; z-index: 10001;"), 
            blocker.setAttribute("data-mce-bogus", "all"), blockerElement = blocker, 
            editor.dom.bind(blockerElement, "mouseup", onBlockerMouseUp), editor.dom.bind(blockerElement, "mousemove", onBlockerMouseMove), 
            editor.dom.bind(blockerElement, "mouseout", onBlockerMouseOut)), dragging = !0, 
            dragHandler = handler, dragBar = bar, editor.dom.addClass(bar, RESIZE_BAR_DRAGGING_CLASS), 
            getBody().appendChild(blockerElement);
        }
        function isCol(target) {
            return editor.dom.hasClass(target, RESIZE_BAR_COL_CLASS);
        }
        function isRow(target) {
            return editor.dom.hasClass(target, RESIZE_BAR_ROW_CLASS);
        }
        function colDragHandler(e) {
            lastX = void 0 !== lastX ? lastX : e.clientX;
            var deltaX = e.clientX - lastX;
            lastX = e.clientX, editor.dom.setStyle(dragBar, "left", editor.dom.getPos(dragBar).x + deltaX + "px");
        }
        function rowDragHandler(e) {
            lastY = void 0 !== lastY ? lastY : e.clientY;
            var deltaY = e.clientY - lastY;
            lastY = e.clientY, editor.dom.setStyle(dragBar, "top", editor.dom.getPos(dragBar).y + deltaY + "px");
        }
        function mouseDownHandler(e) {
            var target = e.target, body = getBody();
            hoverTable && (body.contains(hoverTable) || hoverTable === body) && (isCol(target) ? (e.preventDefault(), 
            editor.dom.setAttrib(target, RESIZE_BAR_COL_DATA_INITIAL_LEFT_ATTRIBUTE, editor.dom.getPos(target).x), 
            lastX = void 0, setupBaseDrag(target, colDragHandler)) : isRow(target) ? (e.preventDefault(), 
            editor.dom.setAttrib(target, RESIZE_BAR_ROW_DATA_INITIAL_TOP_ATTRIBUTE, editor.dom.getPos(target).y), 
            lastY = void 0, setupBaseDrag(target, rowDragHandler)) : clearBars());
        }
        function mouseOverHandler(e) {
            dragging || (e = editor.dom.getParent(e.target, "table")) && getBody().contains(e) && "false" !== e.getAttribute("contenteditable") && !editor.dom.getParent(e, '[contenteditable="false"]', getBody()) && refreshBars(hoverTable = e);
        }
        function onObjectResized(ed, table) {
            var newCellSizes;
            table && "TABLE" === table.nodeName && (newCellSizes = [], each$1(table.rows, function(row) {
                each$1(row.cells, function(cell) {
                    newCellSizes.push({
                        cell: cell,
                        width: parseFloat(editor.dom.getStyle(cell, "width", !0))
                    });
                });
            }), each$1(newCellSizes, function(item) {
                isNaN(item.width) || (editor.dom.setStyle(item.cell, "width", formatSize(item.width, "px")), 
                editor.dom.setAttrib(item.cell, "width", null));
            }));
        }
        return editor.onInit.add(function() {
            editor.dom.bind(getBody(), "mousedown", mouseDownHandler), editor.dom.bind(getBody(), "mouseover", mouseOverHandler), 
            editor.onObjectResized && editor.onObjectResized.add(onObjectResized);
        }), editor.onKeyDown.add(function(ed, e) {
            switch (e.keyCode) {
              case VK$1.LEFT:
              case VK$1.RIGHT:
              case VK$1.UP:
              case VK$1.DOWN:
                clearBars();
            }
        }), editor.onRemove.add(function() {
            cancelDelayedDropEvent(), clearBars();
            var body = getBody();
            body && (editor.dom.unbind(body, "mousedown", mouseDownHandler), editor.dom.unbind(body, "mouseover", mouseOverHandler));
        }), {
            adjustWidth: adjustWidth,
            adjustHeight: adjustHeight,
            clearBars: clearBars,
            drawBars: drawBars,
            isDragging: function() {
                return !!dragging;
            }
        };
    }
    var DOM = ibis.DOM, Event = ibis.dom.Event, each = ibis.each, VK = ibis.VK, TreeWalker = ibis.dom.TreeWalker, Delay = ibis.util.Delay;
    ibis.PluginManager.add("table", function(ed, url) {
        var winMan, clipboardRows, resizeBars, hasCellSelection = !0;
        function createTableGrid(node) {
            var selection = ed.selection, node = ed.dom.getParent(node || selection.getNode(), "table");
            if (node) return new TableGrid(node, ed.dom, selection, ed.settings);
        }
        function cleanup(force) {
            ed.getBody().style.webkitUserSelect = "", (force || hasCellSelection) && (ed.dom.removeClass(ed.dom.select("td.mceSelected,th.mceSelected"), "mceSelected"), 
            hasCellSelection = !1);
        }
        !1 !== ed.settings.object_resizing && !1 !== ed.settings.table_resize_bars && (resizeBars = ResizeBars(ed)), 
        ed.addButton("table", "table.desc", "mceInsertTable", !0), ed.getParam("table_buttons", 1) && each([ [ "table", "table.desc", "mceInsertTable", !0 ], [ "delete_table", "table.del", "mceTableDelete" ], [ "delete_col", "table.delete_col_desc", "mceTableDeleteCol" ], [ "delete_row", "table.delete_row_desc", "mceTableDeleteRow" ], [ "col_after", "table.col_after_desc", "mceTableInsertColAfter" ], [ "col_before", "table.col_before_desc", "mceTableInsertColBefore" ], [ "row_after", "table.row_after_desc", "mceTableInsertRowAfter" ], [ "row_before", "table.row_before_desc", "mceTableInsertRowBefore" ], [ "row_props", "table.row_desc", "mceTableRowProps", !0 ], [ "cell_props", "table.cell_desc", "mceTableCellProps", !0 ], [ "split_cells", "table.split_cells_desc", "mceTableSplitCells", !0 ], [ "merge_cells", "table.merge_cells_desc", "mceTableMergeCells", !0 ] ], function(c) {
            ed.addButton(c[0], {
                title: c[1],
                cmd: c[2],
                ui: c[3]
            });
        }), ed.onPreInit.add(function() {
            var isMobile;
            ed.onSetContent.add(function(ed, e) {
                cleanup(!0), each(ed.dom.select("table"), function(table) {
                    ed.dom.addClass(table, "mce-item-table"), each(ed.dom.select("td,th", table), function(cell) {
                        (ed.dom.isEmpty(cell) || !cell.firstElementChild && /^[\s\u00a0\u200b]+$/.test(cell.textContent)) && (cell.innerHTML = '<br data-mce-bogus="1" />');
                    });
                });
            }), ed.onPastePostProcess.add(function(ed, args) {
                var dom = ed.dom;
                dom.addClass(dom.select("table", args.node), "mce-item-table"), 
                each(dom.select("td[valign]", args.node), function(elm) {
                    dom.setStyle(elm, "vertical-align", elm.getAttribute("valign")), 
                    elm.removeAttribute("valign");
                });
            }), !1 !== ed.settings.table_merge_content_on_paste && ed.onPasteBeforeInsert.add(function(ed, o) {
                var table, dom = ed.dom, elm = o.node;
                (elm = o.internal && !elm ? ed.dom.create("div", {}, o.content) : elm) && (table = elm.firstChild) && "TABLE" === table.nodeName && 1 === elm.childNodes.length && (elm = ed.selection.getNode(), 
                dom = dom.getParent(elm, "td,th")) && function(ed, startCell, table) {
                    for (var dom = ed.dom, existingTable = dom.getParent(startCell, "table"), startRowIndex = startCell.parentNode.rowIndex, startColIndex = Array.prototype.indexOf.call(startCell.parentNode.cells, startCell), maxCellsInNewContent = 0, i = 0; i < table.rows.length; i++) maxCellsInNewContent = Math.max(maxCellsInNewContent, table.rows[i].cells.length);
                    var requiredCellCount = startColIndex + maxCellsInNewContent, extraCellsNeeded = 0;
                    for ((ed = existingTable.rows[startRowIndex]) && (extraCellsNeeded = Math.max(0, requiredCellCount - ed.cells.length)), 
                    i = 0; i < existingTable.rows.length; i++) {
                        var currentRow = existingTable.rows[i];
                        if ("THEAD" !== currentRow.parentNode.tagName && "TH" !== currentRow.cells[0].tagName) for (var j = 0; j < extraCellsNeeded; j++) currentRow.insertCell(-1).innerHTML = '<br data-mce-bogus="1" />';
                    }
                    0 < extraCellsNeeded && existingTable.querySelectorAll("thead > tr").forEach(function(headerRow) {
                        for (var i = 0; i < extraCellsNeeded; i++) {
                            var newCell = dom.create("th");
                            newCell.innerHTML = '<br data-mce-bogus="1" />', headerRow.appendChild(newCell);
                        }
                    });
                    for (var totalRowsNeeded = startRowIndex + table.rows.length; existingTable.rows.length < totalRowsNeeded; ) for (var newRow = existingTable.insertRow(-1), i = 0; i < requiredCellCount; i++) newRow.insertCell(-1).innerHTML = '<br data-mce-bogus="1" />';
                    for (i = 0; i < table.rows.length; i++) for (currentRow = existingTable.rows[startRowIndex + i] || existingTable.insertRow(startRowIndex + i), 
                    j = 0; j < table.rows[i].cells.length; j++) {
                        for (var targetCellIndex = startColIndex + j; currentRow.cells.length <= targetCellIndex; ) currentRow.insertCell(-1).innerHTML = '<br data-mce-bogus="1" />';
                        var cell = table.rows[i].cells[j];
                        "" === cell.innerHTML.trim() && (cell.innerHTML = '<br data-mce-bogus="1" />'), 
                        currentRow.cells[targetCellIndex].innerHTML = cell.innerHTML;
                    }
                    return 1;
                }(ed, dom, table) && (o.terminate = !0, ed.undoManager.add());
            }), ed.onGetContent.add(function(ed, o) {
                var rows, sel;
                (o.selection || o.contextual) && (sel = ed.selection, sel = ed.dom.getParent(sel.getStart(), "table")) && (rows = [], 
                each(sel.rows, function(row) {
                    var cells = [];
                    each(row.cells, function(cell) {
                        ed.dom.hasClass(cell, "mceSelected") && cells.push(cell);
                    }), cells.length && (cells.length === row.cells.length ? rows.push(row) : rows.push(cells));
                }), rows.length) && (rows.length === sel.rows.length ? (sel = sel.cloneNode(!0), 
                ed.dom.removeClass(ed.dom.select("td.mceSelected,th.mceSelected", sel), "mceSelected"), 
                o.content = sel.outerHTML) : (sel = rows.map(function(row) {
                    return "<tr>" + row.map(function(cell) {
                        cell = cell.cloneNode(!0);
                        return ed.dom.removeClass(cell, "mceSelected"), cell.outerHTML;
                    }).join("") + "</tr>";
                }), o.content = "<table>" + sel.join("") + "</table>"));
            }), isMobile = window.matchMedia("(max-width: 600px)").matches, isMobile = ed.getParam("table_basic_dialog", !1) || isMobile, 
            function(ed, isBasicDialog) {
                var cm = ed.controlManager, tableForm = cm.createForm("table_std_form"), advancedForm = cm.createForm("table_advanced_form"), colsCtrl = cm.createTextBox("table_cols", {
                    label: ed.getLang("table.cols", "Columns"),
                    name: "cols",
                    subtype: "number",
                    attributes: {
                        step: 1,
                        min: 1
                    },
                    value: ed.getParam("table_default_cols", 2)
                }), rowCtrl = (tableForm.add(colsCtrl), cm.createTextBox("table_rows", {
                    label: ed.getLang("table.rows", "Rows"),
                    name: "rows",
                    subtype: "number",
                    attributes: {
                        step: 1,
                        min: 1
                    },
                    value: ed.getParam("table_default_rows", 2)
                })), cellspacingCtrl = (tableForm.add(rowCtrl), cm.createTextBox("table_cellspacing", {
                    label: ed.getLang("table.cellspacing", "Cell Spacing"),
                    name: "cellspacing",
                    subtype: "number",
                    attributes: {
                        step: 1,
                        min: 1
                    },
                    value: ed.getParam("table_default_cellspacing", "")
                })), cellspacingCtrl = (tableForm.add(cellspacingCtrl), cm.createTextBox("table_cellpadding", {
                    label: ed.getLang("table.cellpadding", "Cell Padding"),
                    name: "cellpadding",
                    subtype: "number",
                    attributes: {
                        step: 1,
                        min: 1
                    },
                    value: ed.getParam("table_default_cellpadding", "")
                })), cellspacingCtrl = (tableForm.add(cellspacingCtrl), cm.createTextBox("table_width", {
                    label: ed.getLang("table.width", "Width"),
                    name: "width",
                    value: ed.getParam("table_default_width", "")
                })), cellspacingCtrl = (tableForm.add(cellspacingCtrl), cm.createTextBox("table_height", {
                    label: ed.getLang("table.height", "Height"),
                    name: "height",
                    value: ed.getParam("table_default_height", "")
                })), cellspacingCtrl = (tableForm.add(cellspacingCtrl), createAlignCtrl(cm, "table", ed)), cellspacingCtrl = (tableForm.add(cellspacingCtrl), 
                createClassesCtrl(cm, "table", ed)), cellspacingCtrl = (tableForm.add(cellspacingCtrl), 
                cm.createCheckBox("table_caption", {
                    label: ed.getLang("table.caption", "Caption"),
                    name: "caption",
                    label_position: "before"
                })), cellspacingCtrl = (tableForm.add(cellspacingCtrl), createIdCtrl(cm, "table", ed, ed.getParam("table_default_id", ""))), summaryCtrl = cm.createTextBox("table_summary", {
                    label: ed.getLang("table.summary", "Summary"),
                    name: "summary",
                    value: ed.getParam("table_default_summary", "")
                }), styleCtrl = createStyleCtrl(cm, "table", ed, ed.getParam("table_default_style", "")), langListCtrl = createLangListCtrl(cm, "table", ed), dirListCtrl = createDirListCtrl(cm, "table", ed), frameCtrl = cm.createListBox("table_frame", {
                    label: ed.getLang("table.frame", "Frame"),
                    onselect: function(v) {},
                    name: "frame"
                }), rulesCtrl = (frameCtrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), 
                each$2([ "void", "above", "below", "hsides", "vsides", "box", "border" ], function(value) {
                    frameCtrl.add(ed.getLang("table.frame_" + value, value), value);
                }), cm.createListBox("table_rules", {
                    label: ed.getLang("table.rules", "Rules"),
                    onselect: function(v) {},
                    name: "rules"
                })), backgroundImageCtrl = (rulesCtrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), 
                each$2([ "none", "groups", "rows", "cols", "all" ], function(value) {
                    rulesCtrl.add(ed.getLang("table.rules_" + value, value), value);
                }), createBackgroundImageCtrl(cm, "table", ed)), backgroundColorCtrl = createBackgroundColorCtrl(cm, "table", ed, ed.getParam("table_default_background_color", "")), borderCtrl = createBorderCtrl(cm, "table", ed), tabs = (advancedForm.add(cellspacingCtrl), 
                advancedForm.add(summaryCtrl), advancedForm.add(styleCtrl), advancedForm.add(langListCtrl), 
                advancedForm.add(dirListCtrl), advancedForm.add(frameCtrl), advancedForm.add(rulesCtrl), 
                advancedForm.add(backgroundImageCtrl), advancedForm.add(backgroundColorCtrl), 
                advancedForm.add(borderCtrl), cm.createTabs("table_tabs"));
                tabs.add({
                    id: "table_tab",
                    title: "Table",
                    items: [ tableForm ]
                }), isBasicDialog || tabs.add({
                    id: "advanced_tab",
                    title: "Advanced",
                    items: [ advancedForm ]
                }), ed.addCommand("mceInsertTable", function() {
                    ed.windowManager.open({
                        title: ed.getLang("table.desc", "Table"),
                        items: [ tabs ],
                        size: "mce-modal-landscape-medium",
                        open: function() {
                            var label = ed.getLang("insert", "Insert"), elm = ed.dom.getParent(ed.selection.getNode(), "table"), data = ((classes = ed.getParam("table_classes", "")).trim().split(" ").filter(function(cls) {
                                return "" !== cls.trim();
                            }), {
                                classes: classes,
                                cellspacing: ed.getParam("table_default_cellspacing", ""),
                                cellpadding: ed.getParam("table_default_cellpadding", ""),
                                width: ed.getParam("table_default_width", ""),
                                height: ed.getParam("table_default_height", "")
                            });
                            if (elm) {
                                for (var label = ed.getLang("update", "Update"), rowsAr = elm.rows, rows = rowsAr.length, cols = 0, i = 0; i < rows; i++) rowsAr[i].cells.length > cols && (cols = rowsAr[i].cells.length);
                                var caption = 0 < elm.getElementsByTagName("caption").length, styles = ed.dom.parseStyle(ed.dom.getAttrib(elm, "style")), width = styles.width || elm.width || "", height = styles.height || elm.height || "", classes = (width = width.replace("px", ""), 
                                height = height.replace("px", ""), (classes = ed.dom.getAttrib(elm, "class")).replace(/mce-[\w\-]+/g, "").replace(/\s+/g, " ").trim().split(" ").filter(function(cls) {
                                    return "" !== cls.trim();
                                })), backgroundColor = styles["background-color"] || "", backgroundImage = styles["background-image"] || "", border = styles.border || "", backgroundImage = backgroundImage.replace(/^url\(["']?/, "").replace(/["']?\)$/, ""), marginLeft = styles["margin-left"] || "", marginRight = styles["margin-right"] || "", align = "";
                                "auto" === marginLeft && "auto" === marginRight ? align = "center" : "auto" === marginLeft ? align = "right" : "auto" === marginRight && (align = "left"), 
                                each$2([ "background-color", "background-image", "width", "height", "border", "margin-left", "margin-right" ], function(key) {
                                    delete styles[key];
                                }), styles = ed.dom.serializeStyle(styles), extend(data, {
                                    cellspacing: elm.cellSpacing || "",
                                    cellpadding: elm.cellPadding || "",
                                    width: width,
                                    height: height,
                                    classes: classes,
                                    caption: caption,
                                    align: align,
                                    style: styles,
                                    background_color: backgroundColor,
                                    background_image: backgroundImage,
                                    border: border
                                }), window.setTimeout(function() {
                                    rowCtrl.setDisabled(!0), colsCtrl.setDisabled(!0);
                                }, 10);
                            }
                            tabs.update(data), DOM$1.setHTML(this.id + "_insert", label);
                        },
                        buttons: [ {
                            title: ed.getLang("common.cancel", "Cancel"),
                            id: "cancel"
                        }, {
                            title: ed.getLang("insert", "Insert"),
                            id: "insert",
                            onsubmit: function(e) {
                                var data = tabs.submit(), styleObj = (data.width && !isNaN(data.width) && (data.width += "px"), 
                                data.height && !isNaN(data.height) && (data.height += "px"), 
                                ed.dom.parseStyle(data.style || "")), styleObj = (styleObj.width = data.width || "", 
                                styleObj.height = data.height || "", data.background_color ? styleObj["background-color"] = data.background_color : delete styleObj["background-color"], 
                                data.background_image ? styleObj["background-image"] = "url(" + data.background_image + ")" : delete styleObj["background-image"], 
                                data.border ? styleObj.border = data.border : delete styleObj.border, 
                                "center" === data.align ? (styleObj["margin-left"] = "auto", 
                                styleObj["margin-right"] = "auto") : "right" === data.align ? (styleObj["margin-left"] = "auto", 
                                styleObj["margin-right"] = "0") : "left" === data.align && (styleObj["margin-left"] = "0", 
                                styleObj["margin-right"] = "auto"), {
                                    cellspacing: data.cellspacing,
                                    cellpadding: data.cellpadding,
                                    style: styleObj,
                                    class: data.classes
                                }), elm = ed.dom.getParent(ed.selection.getNode(), "table");
                                if (elm) {
                                    var styles = ed.dom.parseStyle(ed.dom.getAttrib(elm, "style"));
                                    delete styles["margin-left"], delete styles["margin-right"], 
                                    extend(styles, styleObj.style), styleObj.style = ed.dom.serializeStyle(styles), 
                                    ed.dom.setAttribs(elm, styleObj), data.caption ? elm.getElementsByTagName("caption").length || ((styles = elm.ownerDocument.createElement("caption")).innerHTML = '<br data-mce-bogus="1"/>', 
                                    elm.insertBefore(styles, elm.firstChild)) : (styles = elm.getElementsByTagName("caption")).length && elm.removeChild(styles[0]);
                                } else {
                                    var html = "";
                                    data.caption && (html += '<caption><br data-mce-bogus="1" /></caption>');
                                    for (var y = 0; y < data.rows; y++) {
                                        html += "<tr>";
                                        for (var x = 0; x < data.cols; x++) html += "<td>&nbsp;</td>";
                                        html += "</tr>";
                                    }
                                    styleObj.style = ed.dom.serializeStyle(styleObj.style);
                                    elm = ed.dom.createHTML("table", styleObj, html);
                                    insertTableHtml(ed, elm);
                                }
                                ed.addVisual(), Event$1.cancel(e);
                            },
                            classes: "primary",
                            scope: self
                        } ]
                    });
                });
            }(ed, isMobile), function(ed, isBasicDialog) {
                var cm = ed.controlManager, form = cm.createForm("table_row_form"), advancedForm = cm.createForm("table_row_advanced_form"), rowtypeCtrl = cm.createListBox("table_row_type", {
                    label: ed.getLang("table.rowtype", "Row Type"),
                    name: "rowtype",
                    onselect: function() {}
                }), items = [ {
                    title: ed.getLang("table.thead", "Header"),
                    value: "thead"
                }, {
                    title: ed.getLang("table.tbody", "Body"),
                    value: "tbody"
                }, {
                    title: ed.getLang("table.tfoot", "Footer"),
                    value: "tfoot"
                } ], items = (each$2(items, function(item) {
                    rowtypeCtrl.add(item.title, item.value);
                }), form.add(rowtypeCtrl), cm.createTextBox("table_row_height", {
                    label: ed.getLang("table.height", "Height"),
                    name: "height"
                })), items = (form.add(items), createClassesCtrl(cm, "table_row", ed)), items = (form.add(items), 
                createAlignCtrl(cm, "table_row", ed)), actionCtrl = (form.add(items), 
                cm.createListBox("table_row_action", {
                    label: ed.getLang("table.action", "Update"),
                    name: "action",
                    onselect: function() {},
                    value: "current"
                })), items = (each$2([ {
                    title: ed.getLang("table.action_current_row", "Update Current Row"),
                    value: "current"
                }, {
                    title: ed.getLang("table.action_odd_rows", "Update Odd Rows"),
                    value: "odd"
                }, {
                    title: ed.getLang("table.action_even_rows", "Update Even Rows"),
                    value: "even"
                }, {
                    title: ed.getLang("table.action_all_rows", "Update All Rows"),
                    value: "all"
                } ], function(item) {
                    actionCtrl.add(item.title, item.value);
                }), createIdCtrl(cm, "table_row", ed)), langListCtrl = createLangListCtrl(cm, "table_row", ed), dirListCtrl = createDirListCtrl(cm, "table_row", ed), rowStyleCtrl = createStyleCtrl(cm, "table_row", ed), rowBackgroundColorCtrl = createBackgroundColorCtrl(cm, "table_row", ed), rowBorderCtrl = createBorderCtrl(cm, "table_row", ed), tabs = (advancedForm.add(items), 
                advancedForm.add(rowStyleCtrl), advancedForm.add(langListCtrl), 
                advancedForm.add(dirListCtrl), advancedForm.add(rowBackgroundColorCtrl), 
                advancedForm.add(rowBorderCtrl), cm.createTabs("table_row_tabs"));
                tabs.add({
                    id: "table_row_tab",
                    title: ed.getLang("table.row_desc", "Row"),
                    items: [ form ]
                }), isBasicDialog || tabs.add({
                    id: "table_row_advanced_tab",
                    title: ed.getLang("table.advanced", "Advanced"),
                    items: [ advancedForm ]
                }), ed.addCommand("mceTableRowProps", function() {
                    ed.windowManager.open({
                        title: ed.getLang("table.row_desc", "Table Rows"),
                        items: [ tabs ],
                        size: "mce-modal-landscape-medium",
                        open: function() {
                            var label = ed.getLang("insert", "Insert"), elm = ed.dom.getParent(ed.selection.getStart(), "tr"), rowtype = elm.parentNode.nodeName.toLowerCase(), height = "";
                            elm && (label = ed.getLang("update", "Update"), height = elm.style.height || elm.height || ""), 
                            -1 !== height.indexOf("px") && (height = height.replace("px", ""));
                            var classes = (classes = ed.dom.getAttrib(elm, "class")).replace(/mce-[\w\-]+/g, "").replace(/\s+/g, " ").trim().split(" ").filter(function(cls) {
                                return "" !== cls.trim();
                            }), styles = ed.dom.parseStyle(ed.dom.getAttrib(elm, "style")), backgroundColor = styles["background-color"] || "", align = styles["text-align"] || "", border = styles.border || "";
                            each$2([ "height", "text-align", "background-color", "border" ], function(key) {
                                delete styles[key];
                            }), tabs.update({
                                rowtype: rowtype,
                                height: height,
                                classes: classes,
                                align: align,
                                action: "current",
                                style: ed.dom.serializeStyle(styles),
                                background_color: backgroundColor,
                                border: border,
                                id: ed.dom.getAttrib(elm, "id") || "",
                                lang: ed.dom.getAttrib(elm, "lang") || "",
                                dir: ed.dom.getAttrib(elm, "dir") || ""
                            }), DOM$1.setHTML(this.id + "_insert", label), actionCtrl.insertBefore(DOM$1.get(this.id + "_cancel")), 
                            actionCtrl.value("current");
                        },
                        buttons: [ {
                            title: ed.getLang("common.cancel", "Cancel"),
                            id: "cancel"
                        }, {
                            title: ed.getLang("insert", "Insert"),
                            id: "insert",
                            onsubmit: function(e) {
                                var data = tabs.submit(), elm = ed.dom.getParent(ed.selection.getStart(), "tr"), styleObj = ed.dom.parseStyle(data.style || ""), elm = (data.height && !isNaN(data.height) && (data.height += "px"), 
                                styleObj.height = data.height || "", data.align ? styleObj["text-align"] = data.align : delete styleObj["text-align"], 
                                data.background_color ? styleObj["background-color"] = data.background_color : delete styleObj["background-color"], 
                                data.border ? styleObj.border = data.border : delete styleObj.border, 
                                ed.dom.setAttrib(elm, "id", data.id || ""), ed.dom.setAttrib(elm, "lang", data.lang || ""), 
                                ed.dom.setAttrib(elm, "dir", data.dir || ""), {
                                    style: ed.dom.serializeStyle(styleObj),
                                    rowtype: data.rowtype,
                                    action: actionCtrl.value() || "current",
                                    class: data.classes
                                });
                                updateRows(ed, elm), Event$1.cancel(e);
                            },
                            classes: "primary",
                            scope: self
                        } ]
                    });
                });
            }(ed, isMobile), function(ed, isBasicDialog) {
                var cm = ed.controlManager, form = cm.createForm("table_cell_form"), advancedForm = cm.createForm("table_cell_advanced_form"), celltypeCtrl = cm.createListBox("table_cell_type", {
                    label: ed.getLang("table.celltype", "Cell Type"),
                    name: "celltype",
                    onselect: function() {}
                }), items = [ {
                    title: ed.getLang("table.th", "Header"),
                    value: "th"
                }, {
                    title: ed.getLang("table.td", "Data"),
                    value: "td"
                } ], items = (each$2(items, function(item) {
                    celltypeCtrl.add(item.title, item.value);
                }), form.add(celltypeCtrl), cm.createTextBox("table_cell_width", {
                    label: ed.getLang("table.width", "Width"),
                    name: "width"
                })), items = (form.add(items), cm.createTextBox("table_cell_height", {
                    label: ed.getLang("table.height", "Height"),
                    name: "height"
                })), items = (form.add(items), createClassesCtrl(cm, "table_cell", ed)), items = (form.add(items), 
                createAlignCtrl(cm, "table_cell", ed)), valignCtrl = (form.add(items), 
                cm.createListBox("table_cell_valign", {
                    label: ed.getLang("table.valign", "Vertical Alignment"),
                    name: "valign",
                    onselect: function() {}
                })), scopeCtrl = (valignCtrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), 
                each$2([ "top", "middle", "bottom" ], function(value) {
                    var label = "middle" === value ? "Center" : value.charAt(0).toUpperCase() + value.slice(1);
                    valignCtrl.add(ed.getLang("table.valign_" + value, label), value);
                }), form.add(valignCtrl), cm.createListBox("table_cell_scope", {
                    label: ed.getLang("table.scope", "Scope"),
                    name: "scope",
                    onselect: function() {}
                })), actionCtrl = (scopeCtrl.add(ed.getLang("common.not_set", "-- Not set --"), ""), 
                each$2([ {
                    title: ed.getLang("table.scope_col", "Column"),
                    value: "col"
                }, {
                    title: ed.getLang("table.scope_row", "Row"),
                    value: "row"
                }, {
                    title: ed.getLang("table.scope_colgroup", "Column Group"),
                    value: "colgroup"
                }, {
                    title: ed.getLang("table.scope_rowgroup", "Row Group"),
                    value: "rowgroup"
                } ], function(item) {
                    scopeCtrl.add(item.title, item.value);
                }), form.add(scopeCtrl), cm.createListBox("table_cell_action", {
                    label: ed.getLang("table.action", "Update"),
                    name: "action",
                    onselect: function() {},
                    value: "current"
                })), items = (each$2([ {
                    title: ed.getLang("table.action_current_cell", "Update Current Cell"),
                    value: "current"
                }, {
                    title: ed.getLang("table.action_all_cells_row", "Update All Cells in Row"),
                    value: "row"
                }, {
                    title: ed.getLang("table.action_all_cells_table", "Update All Cells in Table"),
                    value: "table"
                } ], function(item) {
                    actionCtrl.add(item.title, item.value);
                }), createIdCtrl(cm, "table_cell", ed)), langListCtrl = createLangListCtrl(cm, "table_cell", ed), dirListCtrl = createDirListCtrl(cm, "table_cell", ed), backgroundColorCtrl = createBackgroundColorCtrl(cm, "table_cell", ed), cellStyleCtrl = createStyleCtrl(cm, "table_cell", ed), cellBackgroundImageCtrl = createBackgroundImageCtrl(cm, "table_cell", ed), cellBorderCtrl = createBorderCtrl(cm, "table_cell", ed), tabs = (advancedForm.add(items), 
                advancedForm.add(cellStyleCtrl), advancedForm.add(langListCtrl), 
                advancedForm.add(dirListCtrl), advancedForm.add(backgroundColorCtrl), 
                advancedForm.add(cellBackgroundImageCtrl), advancedForm.add(cellBorderCtrl), 
                cm.createTabs("table_cell_tabs"));
                tabs.add({
                    id: "table_cell_tab",
                    title: ed.getLang("table.cell", "Cell"),
                    items: [ form ]
                }), isBasicDialog || tabs.add({
                    id: "table_cell_advanced_tab",
                    title: ed.getLang("table.advanced", "Advanced"),
                    items: [ advancedForm ]
                }), ed.addCommand("mceTableCellProps", function() {
                    ed.windowManager.open({
                        title: ed.getLang("table.cell_desc", "Table Cells"),
                        items: [ tabs ],
                        size: "mce-modal-landscape-medium",
                        open: function() {
                            var label = ed.getLang("insert", "Insert"), elm = ed.dom.getParent(ed.selection.getStart(), "td,th"), celltype = elm.nodeName.toLowerCase(), width = "", height = "", styles = ed.dom.parseStyle(ed.dom.getAttrib(elm, "style")), width = (elm && (label = ed.getLang("update", "Update"), 
                            width = styles.width || "", height = styles.height || ""), 
                            width.replace("px", "")), height = height.replace("px", ""), classes = (classes = ed.dom.getAttrib(elm, "class")).replace(/mce-[\w\-]+/g, "").replace(/\s+/g, " ").trim().split(" ").filter(function(cls) {
                                return "" !== cls.trim();
                            }), backgroundColor = styles["background-color"] || "", backgroundImage = (styles["background-image"] || "").replace(/^url\(["']?/, "").replace(/["']?\)$/, ""), border = styles.border || "";
                            each$2([ "width", "height", "text-align", "vertical-align", "background-color", "background-image", "border" ], function(key) {
                                delete styles[key];
                            }), tabs.update({
                                celltype: celltype,
                                width: width,
                                height: height,
                                classes: classes,
                                align: styles["text-align"] || "",
                                valign: styles["vertical-align"] || "",
                                scope: ed.dom.getAttrib(elm, "scope") || "",
                                action: "current",
                                style: ed.dom.serializeStyle(styles),
                                id: ed.dom.getAttrib(elm, "id") || "",
                                lang: ed.dom.getAttrib(elm, "lang") || "",
                                dir: ed.dom.getAttrib(elm, "dir") || "",
                                background_color: backgroundColor,
                                background_image: backgroundImage,
                                border: border
                            }), DOM$1.setHTML(this.id + "_insert", label), actionCtrl.insertBefore(DOM$1.get(this.id + "_cancel")), 
                            actionCtrl.value("current");
                        },
                        buttons: [ {
                            title: ed.getLang("common.cancel", "Cancel"),
                            id: "cancel"
                        }, {
                            title: ed.getLang("insert", "Insert"),
                            id: "insert",
                            onsubmit: function(e) {
                                var data = tabs.submit(), elm = ed.dom.getParent(ed.selection.getStart(), "td,th"), styleObj = ed.dom.parseStyle(data.style || ""), elm = (data.width && !isNaN(data.width) && (data.width += "px"), 
                                data.height && !isNaN(data.height) && (data.height += "px"), 
                                styleObj.width = data.width || "", styleObj.height = data.height || "", 
                                data.background_color ? styleObj["background-color"] = data.background_color : delete styleObj["background-color"], 
                                data.background_image ? styleObj["background-image"] = "url(" + data.background_image + ")" : delete styleObj["background-image"], 
                                data.border ? styleObj.border = data.border : delete styleObj.border, 
                                data.align ? styleObj["text-align"] = data.align : delete styleObj["text-align"], 
                                data.valign ? styleObj["vertical-align"] = data.valign : delete styleObj["vertical-align"], 
                                ed.dom.setAttrib(elm, "id", data.id || ""), ed.dom.setAttrib(elm, "lang", data.lang || ""), 
                                ed.dom.setAttrib(elm, "dir", data.dir || ""), ed.dom.setAttrib(elm, "scope", data.scope || ""), 
                                {
                                    style: ed.dom.serializeStyle(styleObj),
                                    celltype: data.celltype,
                                    action: actionCtrl.value() || "current",
                                    class: data.classes
                                });
                                updateCells(ed, elm), Event$1.cancel(e);
                            },
                            classes: "primary",
                            scope: self
                        } ]
                    });
                });
            }(ed, isMobile), function(ed) {
                var cm = ed.controlManager, form = cm.createForm("table_merge_form"), colsCtrl = cm.createTextBox("table_merge_cols", {
                    label: ed.getLang("table.cols", "Columns"),
                    name: "cols",
                    subtype: "number",
                    value: 1
                }), rowsCtrl = (form.add(colsCtrl), cm.createTextBox("table_merge_rows", {
                    label: ed.getLang("table.rows", "Rows"),
                    name: "rows",
                    subtype: "number",
                    value: 1
                }));
                form.add(rowsCtrl), ed.addCommand("mceTableMergeCells", function() {
                    var grid = createTableGrid(), cell = ed.dom.getParent(ed.selection.getNode(), "th,td");
                    ed.dom.select("td.mceSelected,th.mceSelected").length ? (grid.merge(), 
                    ed.execCommand("mceRepaint"), cleanup()) : ed.windowManager.open({
                        title: ed.getLang("table.merge_cells_desc", "Merge Cells"),
                        items: [ form ],
                        size: "mce-modal-landscape-small",
                        open: function() {
                            var rowSpan = 1, colSpan = 1;
                            cell && (rowSpan = cell.rowSpan, colSpan = cell.colSpan), 
                            colsCtrl.value(colSpan), rowsCtrl.value(rowSpan);
                        },
                        buttons: [ {
                            title: ed.getLang("common.cancel", "Cancel"),
                            id: "cancel"
                        }, {
                            title: ed.getLang("update", "Update"),
                            id: "insert",
                            onsubmit: function(e) {
                                var data = form.submit();
                                grid.merge(cell, data.cols, data.rows), ed.execCommand("mceRepaint"), 
                                cleanup(), Event.cancel(e);
                            },
                            classes: "primary",
                            scope: self
                        } ]
                    });
                });
            }(ed), ed.serializer.addNodeFilter("td,th", function(nodes) {
                for (var pad = ed.getParam("table_pad_empty_cells", !0), i = nodes.length; i--; ) {
                    var textNode, node, fc = (node = nodes[i]).firstChild;
                    pad ? fc && (fc.next || "br" !== fc.name || !fc.attr("data-mce-bogus")) || (node.empty(), 
                    (textNode = new ibis.html.Node("#text", 3)).value = "\xa0", 
                    node.append(textNode)) : fc && !fc.next && 3 === fc.type && "\xa0" === fc.value && node.empty();
                }
            }), ed.getParam("table_pad_empty_cells", !0) || ((isMobile = ed.schema.elements).th && (isMobile.th.paddEmpty = !1), 
            isMobile.td && (isMobile.td.paddEmpty = !1));
        }), ed.onPreProcess.add(function(ed, args) {
            var nodes, i, node, value, dom = ed.dom;
            if ("html4" === ed.settings.schema) for (i = (nodes = dom.select("table,td,th,tr", args.node)).length; i--; ) {
                node = nodes[i], dom.setAttrib(node, "data-mce-style", ""), "auto" === dom.getStyle(node, "margin-left") && "auto" === dom.getStyle(node, "margin-right") && (dom.setAttrib(node, "align", "center"), 
                dom.setStyles(node, {
                    "margin-left": "",
                    "margin-right": ""
                }));
                var flt = dom.getStyle(node, "float"), flt = ("left" !== flt && "right" !== flt || (dom.setAttrib(node, "align", flt), 
                dom.setStyle(node, "float", "")), dom.getStyle(node, "text-align"));
                flt && (dom.setAttrib(node, "align", flt), dom.setStyle(node, "text-align", ""));
            }
            for (i = (nodes = dom.select("table, td, th", args.node)).length; i--; ) node = nodes[i], 
            (value = dom.getAttrib(node, "width")) && (dom.setStyle(node, "width", value), 
            dom.setAttrib(node, "width", "")), (value = dom.getAttrib(node, "height")) && (dom.setStyle(node, "height", value), 
            dom.setAttrib(node, "height", ""));
        }), ed.onNodeChange.add(function(ed, cm, n) {
            n = ed.selection.getStart(), p = ed.dom.getParent(n, "td,th,caption"), 
            cm.setActive("table", "TABLE" === n.nodeName || !!p), p && (parent = ed.dom.getParent(p, "TABLE")), 
            p && "CAPTION" === p.nodeName && (p = 0);
            var p, parent, n = !1;
            parent && 1 < ed.dom.select("td.mceSelected,th.mceSelected", parent).length && (n = !0), 
            ed.getParam("table_buttons", 1) && (cm.setDisabled("delete_table", !p), 
            cm.setDisabled("delete_col", !p), cm.setDisabled("delete_row", !p), 
            cm.setDisabled("col_after", !p || n), cm.setDisabled("col_before", !p || n), 
            cm.setDisabled("row_after", !p || n), cm.setDisabled("row_before", !p || n), 
            cm.setDisabled("row_props", !p), cm.setDisabled("cell_props", !p), cm.setDisabled("split_cells", !p || n), 
            cm.setDisabled("merge_cells", !n), cm.setDisabled("table_props", !p));
        }), ed.onClick.add(function(ed, e) {
            var n = e.target;
            "TABLE" == (n = e.altKey && ed.dom.is(n, "td,th,caption") ? ed.dom.getParent(n, "table") : n).nodeName && (ed.selection.select(n), 
            ed.nodeChanged());
        }), ed.onInit.add(function(ed) {
            var tableGrid, getSingleChildNode, isTextNode, startCell, startTable, lastMouseOverTarget, dom = ed.dom;
            function isCellInTable(table, cell) {
                return table && cell && table === dom.getParent(cell, "table");
            }
            function moveWebKitSelection() {
                function eventHandler(e) {
                    var preBrowserNode, node, key = e.keyCode;
                    function handle(upBool, sourceNode) {
                        var siblingDirection = upBool ? "previousSibling" : "nextSibling", currentRow = ed.dom.getParent(sourceNode, "tr"), siblingRow = currentRow[siblingDirection];
                        if (siblingRow) return moveCursorToRow(ed, sourceNode, siblingRow, upBool), 
                        e.preventDefault(), !0;
                        var siblingRow = ed.dom.getParent(currentRow, "table"), middleNode = currentRow.parentNode, parentNodeName = middleNode.nodeName.toLowerCase();
                        if ("tbody" === parentNodeName || parentNodeName === (upBool ? "tfoot" : "thead")) {
                            parentNodeName = function(upBool, topNode, secondNode, nodeName) {
                                var nodeName = ed.dom.select(">" + nodeName, topNode), position = nodeName.indexOf(secondNode);
                                {
                                    if (upBool && 0 === position || !upBool && position === nodeName.length - 1) return function(upBool, parent) {
                                        upBool = upBool ? "thead" : "tfoot", upBool = ed.dom.select(">" + upBool, parent);
                                        return 0 !== upBool.length ? upBool[0] : null;
                                    }(upBool, topNode);
                                    if (-1 === position) return topNode = "thead" === secondNode.tagName.toLowerCase() ? 0 : nodeName.length - 1, 
                                    nodeName[topNode];
                                }
                                return nodeName[position + (upBool ? -1 : 1)];
                            }(upBool, siblingRow, middleNode, "tbody");
                            if (null !== parentNodeName) return function(upBool, targetParent, sourceNode) {
                                targetParent = getChildForDirection(targetParent, upBool);
                                targetParent && moveCursorToRow(ed, sourceNode, targetParent, upBool);
                                return e.preventDefault(), !0;
                            }(upBool, parentNodeName, sourceNode);
                        }
                        return function(upBool, currentRow, siblingDirection, table) {
                            siblingDirection = table[siblingDirection];
                            if (siblingDirection) return moveCursorToStartOfElement(siblingDirection), 
                            !0;
                            siblingDirection = ed.dom.getParent(table, "td,th");
                            if (siblingDirection) return handle(upBool, siblingDirection);
                            return moveCursorToStartOfElement(getChildForDirection(currentRow, !upBool)), 
                            e.preventDefault(), !1;
                        }(upBool, currentRow, siblingDirection, siblingRow);
                    }
                    function getChildForDirection(parent, up) {
                        parent = parent && parent[up ? "lastChild" : "firstChild"];
                        return parent && "BR" === parent.nodeName ? ed.dom.getParent(parent, "td,th") : parent;
                    }
                    function moveCursorToStartOfElement(n) {
                        ed.selection.setCursorLocation(n, 0);
                    }
                    function moveCursorToRow(ed, node, row, upBool) {
                        ed = function(rowElement, columnIndex) {
                            var c = 0, r = 0;
                            return each(rowElement.children, function(cell, i) {
                                if (c += getSpanVal(cell, "colspan"), r = i, columnIndex < c) return !1;
                            }), r;
                        }(row, function(column) {
                            for (var colIndex = 0, c = column; c.previousSibling; ) colIndex += getSpanVal(c = c.previousSibling, "colspan");
                            return colIndex;
                        }(ed.dom.getParent(node, "td,th"))), node = row.childNodes[ed];
                        moveCursorToStartOfElement(getChildForDirection(node, upBool) || node);
                    }
                    function shouldFixCaret(preBrowserNode) {
                        var newNode = ed.selection.getNode(), newNode = ed.dom.getParent(newNode, "td,th"), preBrowserNode = ed.dom.getParent(preBrowserNode, "td,th");
                        return newNode && newNode !== preBrowserNode && (preBrowserNode = preBrowserNode, 
                        ed.dom.getParent(newNode, "TABLE") === ed.dom.getParent(preBrowserNode, "TABLE"));
                    }
                    key != VK.UP && key != VK.DOWN || (node = ed.selection.getNode(), 
                    null === ed.dom.getParent(node, "tr")) || (preBrowserNode = ed.selection.getNode(), 
                    Delay.setEditorTimeout(ed, function() {
                        shouldFixCaret(preBrowserNode) && handle(!e.shiftKey && key === VK.UP, preBrowserNode);
                    }, 0));
                }
                ed.onKeyDown.add(function(e) {
                    eventHandler(e);
                });
            }
            function fixBeforeTableCaretBug() {
                ed.onKeyDown.add(function(e) {
                    var rng, table, dom = ed.dom;
                    (37 == e.keyCode || 38 == e.keyCode) && (rng = ed.selection.getRng(), 
                    table = dom.getParent(rng.startContainer, "table")) && ed.getBody().firstChild == table && function(rng, par) {
                        var doc = par.ownerDocument, rng2 = doc.createRange();
                        return rng2.setStartBefore(par), rng2.setEnd(rng.endContainer, rng.endOffset), 
                        (par = doc.createElement("body")).appendChild(rng2.cloneContents()), 
                        0 === par.innerHTML.replace(/<(br|img|object|embed|input|textarea)[^>]*>/gi, "-").replace(/<[^>]+>/g, "").length;
                    }(rng, table) && ((rng = dom.createRng()).setStartBefore(table), 
                    rng.setEndBefore(table), ed.selection.setRng(rng), e.preventDefault());
                });
            }
            function fixTableCellSelection() {
                function fixSelection() {
                    var rng = ed.selection.getRng(), n = ed.selection.getNode(), currentCell = ed.dom.getParent(rng.startContainer, "TD,TH");
                    if (function(ed, rng, n, currentCell) {
                        var tableParent;
                        return (ed = ed.dom.getParent(rng.startContainer, "TABLE")) && (tableParent = ed.parentNode), 
                        ed = 3 == rng.startContainer.nodeType && 0 === rng.startOffset && 0 === rng.endOffset && currentCell && ("TR" == n.nodeName || n == tableParent), 
                        rng = ("TD" == n.nodeName || "TH" == n.nodeName) && !currentCell, 
                        ed || rng;
                    }(ed, rng, n, currentCell)) {
                        for (var end = (currentCell = currentCell || n).lastChild; end.lastChild; ) end = end.lastChild;
                        3 == end.nodeType && (rng.setEnd(end, end.data.length), 
                        ed.selection.setRng(rng));
                    }
                }
                ed.onKeyDown.add(function() {
                    fixSelection();
                }), ed.onMouseDown.add(function(e) {
                    2 != e.button && fixSelection();
                });
            }
            function placeCaretInCell(cell) {
                ed.selection.select(cell, !0), ed.selection.collapse(!0);
            }
            function clearCell(cell) {
                ed.dom.empty(cell), function(cell) {
                    cell.hasChildNodes() || (cell.innerHTML = '<br data-mce-bogus="1" />');
                }(cell);
            }
            function isEmptyNode(node) {
                return ed.dom.isEmpty(node) || "\xa0" === function(node) {
                    node = getSingleChildNode(node);
                    return isTextNode(node) && 1 === node.data.length ? node.data : null;
                }(node);
            }
            winMan = ed.windowManager, "html4" === ed.settings.schema && ibis.each("left,center,right,full".split(","), function(name) {
                var fmts = ed.formatter.get("align" + name);
                ibis.each(fmts, function(fmt) {
                    fmt.onformat = function(elm, fmt) {
                        /^(TABLE|TH|TD|TR)$/.test(elm.nodeName) && ("full" === name && (name = "justify"), 
                        ed.dom.setAttrib(elm, "align", name));
                    };
                });
            }), ed.onKeyUp.add(function(ed, e) {
                cleanup();
            }), ed.onKeyDown.add(function(e) {
                var selectedTableCells, cell, table;
                e.keyCode != VK.DELETE && e.keyCode != VK.BACKSPACE || e.isDefaultPrevented() || (table = ed.dom.getParent(ed.selection.getStart(), "table")) && (table = ed.dom.select("td,th", table), 
                0 === (selectedTableCells = ibis.grep(table, function(cell) {
                    return !!ed.dom.getAttrib(cell, "data-mce-selected");
                })).length ? (cell = ed.dom.getParent(ed.selection.getStart(), "td,th"), 
                ed.selection.isCollapsed() && cell && ed.dom.isEmpty(cell) && (e.preventDefault(), 
                clearCell(cell), placeCaretInCell(cell))) : (e.preventDefault(), 
                ed.undoManager.add(), table.length == selectedTableCells.length ? ed.execCommand("mceTableDelete") : (ibis.each(selectedTableCells, clearCell), 
                placeCaretInCell(selectedTableCells[0]))));
            }), getSingleChildNode = function(node) {
                return node.firstChild === node.lastChild && node.firstChild;
            }, isTextNode = function(node) {
                return node && 3 === node.nodeType;
            }, ed.onKeyDown.add(function(e) {
                var container, node;
                (function(e) {
                    return (e.keyCode == VK.DELETE || e.keyCode == VK.BACKSPACE) && !e.isDefaultPrevented();
                })(e) && (container = ed.dom.getParent(ed.selection.getStart(), "caption"), 
                node = container) && "CAPTION" == node.nodeName && "TABLE" == node.parentNode.nodeName && isEmptyNode(container) && e.preventDefault();
            }), ed.onMouseDown.add(function(ed, e) {
                2 != e.button && (cleanup(), startCell = dom.getParent(e.target, "td,th"), 
                startTable = dom.getParent(startCell, "table"));
            }), dom.bind(ed.getDoc(), "mouseover", function(e) {
                var currentCell, target = e.target;
                if ((!resizeBars || !resizeBars.isDragging()) && target !== lastMouseOverTarget && (lastMouseOverTarget = target, 
                startTable) && startCell && (currentCell = dom.getParent(target, "td,th"), 
                isCellInTable(startTable, currentCell) || (currentCell = dom.getParent(startTable, "td,th")), 
                startCell !== currentCell || hasCellSelection) && isCellInTable(startTable, currentCell)) {
                    e.preventDefault(), tableGrid || ((tableGrid = createTableGrid(startTable)).setStartCell(startCell), 
                    ed.getBody().style.webkitUserSelect = "none"), tableGrid.setEndCell(currentCell), 
                    hasCellSelection = !0, resizeBars && resizeBars.clearBars(), 
                    target = ed.selection.getSel();
                    try {
                        target.removeAllRanges ? target.removeAllRanges() : target.empty();
                    } catch (ex) {}
                }
            }), ed.onMouseUp.add(function() {
                var selectedCells, walker, lastNode, sel = ed.selection;
                function setPoint(node, start) {
                    var walker = new TreeWalker(node, node);
                    do {
                        if (3 == node.nodeType) return void (start ? rng.setStart(node, 0) : rng.setEnd(node, node.nodeValue.length));
                        if ("BR" == node.nodeName) return void (start ? rng.setStartBefore(node) : rng.setEndBefore(node));
                    } while (node = start ? walker.next() : walker.prev());
                }
                if (startCell) {
                    if (tableGrid && (ed.getBody().style.webkitUserSelect = ""), 
                    0 < (selectedCells = dom.select("td.mceSelected,th.mceSelected")).length) {
                        var parent = dom.getParent(selectedCells[0], "table"), rng = dom.createRng(), node = selectedCells[0];
                        rng.setStartBefore(node), rng.setEndAfter(node), setPoint(node, 1), 
                        walker = new TreeWalker(node, parent);
                        do {
                            if ("TD" == node.nodeName || "TH" == node.nodeName) {
                                if (!dom.hasClass(node, "mceSelected")) break;
                                lastNode = node;
                            }
                        } while (node = walker.next());
                        setPoint(lastNode), sel.setRng(rng);
                    }
                    ed.nodeChanged(), startCell = tableGrid = startTable = lastMouseOverTarget = null;
                }
            }), ibis.isWebKit && (moveWebKitSelection(), fixTableCellSelection()), 
            ibis.isGecko && (fixBeforeTableCaretBug(), ed.dom.bind("KeyDown SetContent VisualAid", function() {
                for (var last = ed.getBody().lastChild; last; last = last.previousSibling) if (3 == last.nodeType) {
                    if (0 < last.nodeValue.length) break;
                } else if (1 == last.nodeType && ("BR" == last.tagName || !last.getAttribute("data-mce-bogus"))) break;
                last && "TABLE" == last.nodeName && (ed.settings.forced_root_block ? ed.dom.add(ed.getBody(), ed.settings.forced_root_block, ed.settings.forced_root_block_attrs, '<br data-mce-bogus="1" />') : ed.dom.add(ed.getBody(), "br", {
                    "data-mce-bogus": "1"
                }));
            }), ed.onPreProcess.add(function(ed, o) {
                o = o.node.lastChild;
                o && ("BR" == o.nodeName || 1 == o.childNodes.length && ("BR" == o.firstChild.nodeName || "\xa0" == o.firstChild.nodeValue)) && o.previousSibling && "TABLE" == o.previousSibling.nodeName && ed.dom.remove(o);
            })), ed && ed.plugins.contextmenu && ed.plugins.contextmenu.onContextMenu.add(function(th, m, e) {
                ed.dom.getParent(e, "td") || ed.dom.getParent(e, "th") || ed.dom.select("td.mceSelected,th.mceSelected").length ? (m.add({
                    title: "table.desc",
                    icon: "table",
                    cmd: "mceInsertTable",
                    value: {
                        action: "insert"
                    }
                }), m.add({
                    title: "table.props_desc",
                    icon: "table_props",
                    cmd: "mceInsertTable"
                }), m.add({
                    title: "table.del",
                    icon: "delete_table",
                    cmd: "mceTableDelete"
                }), m.addSeparator(), (e = m.addMenu({
                    title: "table.cell"
                })).add({
                    title: "table.cell_desc",
                    icon: "cell_props",
                    cmd: "mceTableCellProps"
                }), e.add({
                    title: "table.split_cells_desc",
                    icon: "split_cells",
                    cmd: "mceTableSplitCells"
                }), e.add({
                    title: "table.merge_cells_desc",
                    icon: "merge_cells",
                    cmd: "mceTableMergeCells"
                }), (e = m.addMenu({
                    title: "table.row"
                })).add({
                    title: "table.row_desc",
                    icon: "row_props",
                    cmd: "mceTableRowProps"
                }), e.add({
                    title: "table.row_before_desc",
                    icon: "row_before",
                    cmd: "mceTableInsertRowBefore"
                }), e.add({
                    title: "table.row_after_desc",
                    icon: "row_after",
                    cmd: "mceTableInsertRowAfter"
                }), e.add({
                    title: "table.delete_row_desc",
                    icon: "delete_row",
                    cmd: "mceTableDeleteRow"
                }), e.addSeparator(), e.add({
                    title: "table.cut_row_desc",
                    icon: "cut",
                    cmd: "mceTableCutRow"
                }), e.add({
                    title: "table.copy_row_desc",
                    icon: "copy",
                    cmd: "mceTableCopyRow"
                }), e.add({
                    title: "table.paste_row_before_desc",
                    icon: "paste",
                    cmd: "mceTablePasteRowBefore"
                }).setDisabled(!clipboardRows), e.add({
                    title: "table.paste_row_after_desc",
                    icon: "paste",
                    cmd: "mceTablePasteRowAfter"
                }).setDisabled(!clipboardRows), (e = m.addMenu({
                    title: "table.col"
                })).add({
                    title: "table.col_before_desc",
                    icon: "col_before",
                    cmd: "mceTableInsertColBefore"
                }), e.add({
                    title: "table.col_after_desc",
                    icon: "col_after",
                    cmd: "mceTableInsertColAfter"
                }), e.add({
                    title: "table.delete_col_desc",
                    icon: "delete_col",
                    cmd: "mceTableDeleteCol"
                })) : m.add({
                    title: "table.desc",
                    icon: "table",
                    cmd: "mceInsertTable"
                });
            });
        });
        url = ed.getParam("site_url") + "index.php?option=com_jce&task=plugin.display&plugin=table";
        each({
            mceTableSplitCells: function(grid) {
                grid.split();
            },
            mceTableInsertRowBefore: function(grid) {
                grid.insertRow(!0);
            },
            mceTableInsertRowAfter: function(grid) {
                grid.insertRow();
            },
            mceTableInsertColBefore: function(grid) {
                grid.insertCol(!0);
            },
            mceTableInsertColAfter: function(grid) {
                grid.insertCol();
            },
            mceTableDeleteCol: function(grid) {
                grid.deleteCols();
            },
            mceTableDeleteRow: function(grid) {
                grid.deleteRows();
            },
            mceTableCutRow: function(grid) {
                clipboardRows = grid.cutRows();
            },
            mceTableCopyRow: function(grid) {
                clipboardRows = grid.copyRows();
            },
            mceTablePasteRowBefore: function(grid) {
                grid.pasteRows(clipboardRows, !0);
            },
            mceTablePasteRowAfter: function(grid) {
                grid.pasteRows(clipboardRows);
            },
            mceTableDelete: function(grid) {
                grid.deleteTable();
            }
        }, function(func, name) {
            ed.addCommand(name, function() {
                var grid = createTableGrid();
                grid && (resizeBars && resizeBars.clearBars(), func(grid), ed.execCommand("mceRepaint"), 
                cleanup());
            });
        }), each({
            mceInsertTable: function(val) {
                winMan.open({
                    url: url,
                    size: "mce-modal-landscape-xlarge"
                }, {
                    plugin_url: url,
                    action: val ? val.action : 0,
                    layout: "table"
                });
            },
            mceTableRowProps: function() {
                winMan.open({
                    url: url + "&slot=row",
                    size: "mce-modal-landscape-xlarge"
                }, {
                    plugin_url: url,
                    layout: "row"
                });
            },
            mceTableCellProps: function() {
                winMan.open({
                    url: url + "&slot=cell",
                    size: "mce-modal-landscape-xlarge"
                }, {
                    plugin_url: url,
                    layout: "cell"
                });
            }
        }, function(func, name) {
            ed.addCommand(name, function(ui, val) {
                func(val);
            });
        }), !1 !== ed.settings.table_tab_navigation && ed.onKeyDown.add(function(ed, e) {
            var cellElm, grid;
            9 == e.keyCode && (cellElm = ed.dom.getParent(ed.selection.getStart(), "th,td")) && (e.preventDefault(), 
            grid = createTableGrid(), e = e.shiftKey ? -1 : 1, ed.undoManager.add(), 
            !grid.moveRelIdx(cellElm, e)) && 0 < e && (grid.insertRow(), grid.refresh(), 
            grid.moveRelIdx(cellElm, e));
        }), this.createControl = function(n, cm) {
            function createMenuGrid(cols, rows) {
                for (var html = '<table role="presentation" class="mceTableSplitMenu"><tbody>', i = 0; i < rows; i++) {
                    html += "<tr>";
                    for (var x = 0; x < cols; x++) html += '<td><a href="#"></a></td>';
                    html += "</tr>";
                }
                return html = (html += "</tbody>") + ('<tfoot><tr><td colspan="' + rows + '" class="mceTableGridCount">&nbsp;</td></tr></tfoot>') + "</table>";
            }
            function menuGridMouseOver(e) {
                var e = e.target, tbody = ("TD" !== e.nodeName && (e = e.parentNode), 
                DOM.getParent(e, "tbody"));
                if (tbody) {
                    var i, rows = tbody.childNodes, tbody = e.parentNode, x = ibis.inArray(tbody.childNodes, e), y = ibis.inArray(rows, tbody);
                    if (!(x < 0 || y < 0)) {
                        for (i = 0; i < rows.length; i++) for (var cells = rows[i].childNodes, z = 0; z < cells.length; z++) x < z || y < i ? DOM.removeClass(cells[z], "selected") : DOM.addClass(cells[z], "selected");
                        DOM.setHTML(DOM.select("td.mceTableGridCount", n), y + 1 + " x " + (x + 1));
                    }
                }
            }
            function menuGridClick(e) {
                for (var el = e.target, el = ("TD" !== el.nodeName && (el = el.parentNode), 
                DOM.getParent(el, "table")), styles = [], width = ed.getParam("table_default_width"), width = (/^[0-9\.]+$/.test(width) && (width += "px"), 
                width && styles.push("width:" + width), ed.getParam("table_default_height")), width = (/^[0-9\.]+$/.test(width) && (width += "px"), 
                width && styles.push("height:" + width), ed.getParam("table_default_border", "")), html = "<table", width = ("" != (width = "html5" == ed.settings.schema && ed.settings.validate ? width && 1 : width) && (html += ' border="' + width + '"'), 
                ed.getParam("table_default_align", "")), classes = ed.getParam("table_classes", ""), rows = ("" != width && "html4" === ed.settings.schema && (html += ' align="' + width + '"'), 
                "" != width && "html4" !== ed.settings.schema && ("center" === width ? (styles.push("margin-left: auto"), 
                styles.push("margin-right: auto")) : styles.push("float: " + width)), 
                classes && (html += ' class="' + classes + '"'), styles.length && (html += ' style="' + styles.join(";") + ';"'), 
                html += ">", ibis.grep(DOM.select("tr", el), function(row) {
                    return DOM.select("td.selected", row).length;
                })), y = 0; y < rows.length; y++) {
                    html += "<tr>";
                    for (var cols = DOM.select("td.selected", rows[y]).length, x = 0; x < cols; x++) html += "<td>" + (ed.settings.validate ? '<br data-mce-bogus="1"/>' : "&nbsp;") + "</td>";
                    html += "</tr>";
                }
                return insertTableHtml(ed, html += "</table>"), ed.addVisual(), 
                Event.cancel(e), !0;
            }
            return "table_insert" === n ? ((cm = cm.createSplitButton("table_insert", {
                title: "table.desc",
                cmd: "mceInsertTable",
                class: "mce_table"
            })).onRenderMenu.add(function(c, m) {
                var tm, sm, sb = (ed.getParam("table_buttons", 1) ? m : tm = m.addMenu({
                    title: "table.desc",
                    icon: "table",
                    cmd: "mceInsertTable"
                })).add({
                    onmouseover: menuGridMouseOver,
                    onclick: menuGridClick,
                    html: createMenuGrid(8, 8)
                });
                m.onShowMenu.add(function() {
                    var n = DOM.get(sb.id);
                    n && (DOM.removeClass(DOM.select(".mceTableSplitMenu td", n), "selected"), 
                    DOM.setHTML(DOM.select(".mceTableSplitMenu .mceTableGridCount", n), "&nbsp;"));
                    var n = ed.selection.getNode(), p = DOM.getParent(n, "table");
                    ibis.walk(m, function(o) {
                        if (o === sb || o === tm) return !1;
                        o.settings.cmd && o.setDisabled(!p);
                    }, "items", m);
                }), ed.getParam("table_buttons", 1) || (m.add({
                    title: "table.del",
                    icon: "delete_table",
                    cmd: "mceTableDelete"
                }), m.addSeparator(), (sm = m.addMenu({
                    title: "table.cell"
                })).add({
                    title: "table.cell_desc",
                    icon: "cell_props",
                    cmd: "mceTableCellProps"
                }), sm.add({
                    title: "table.split_cells_desc",
                    icon: "split_cells",
                    cmd: "mceTableSplitCells"
                }), sm.add({
                    title: "table.merge_cells_desc",
                    icon: "merge_cells",
                    cmd: "mceTableMergeCells"
                }), (sm = m.addMenu({
                    title: "table.row"
                })).add({
                    title: "table.row_desc",
                    icon: "row_props",
                    cmd: "mceTableRowProps"
                }), sm.add({
                    title: "table.row_before_desc",
                    icon: "row_before",
                    cmd: "mceTableInsertRowBefore"
                }), sm.add({
                    title: "table.row_after_desc",
                    icon: "row_after",
                    cmd: "mceTableInsertRowAfter"
                }), sm.add({
                    title: "table.delete_row_desc",
                    icon: "delete_row",
                    cmd: "mceTableDeleteRow"
                }), sm.addSeparator(), sm.add({
                    title: "table.cut_row_desc",
                    icon: "cut",
                    cmd: "mceTableCutRow"
                }), sm.add({
                    title: "table.copy_row_desc",
                    icon: "copy",
                    cmd: "mceTableCopyRow"
                }), sm.add({
                    title: "table.paste_row_before_desc",
                    icon: "paste",
                    cmd: "mceTablePasteRowBefore"
                }), sm.add({
                    title: "table.paste_row_after_desc",
                    icon: "paste",
                    cmd: "mceTablePasteRowAfter"
                }), (sm = m.addMenu({
                    title: "table.col"
                })).add({
                    title: "table.col_before_desc",
                    icon: "col_before",
                    cmd: "mceTableInsertColBefore"
                }), sm.add({
                    title: "table.col_after_desc",
                    icon: "col_after",
                    cmd: "mceTableInsertColAfter"
                }), sm.add({
                    title: "table.delete_col_desc",
                    icon: "delete_col",
                    cmd: "mceTableDeleteCol"
                }));
            }), cm) : null;
        };
    });
}();