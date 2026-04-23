/* =============================================================================
   TRIVIA ADMIN — CSV uploader and importer
   Version: 1.0

   Access control: client-side wallet check on load; server-side re-check
   inside import_trivia_questions(). The server is the authority — the
   client check just avoids showing the uploader to random visitors.
   ============================================================================= */


// =============================================================================
// STATE
// =============================================================================

let adminWallet = null;   // confirmed admin wallet string, once access is verified
let parsedRows  = null;   // { valid: [{row, data}], invalid: [{row, reason, raw}] }


// =============================================================================
// BOOT
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await window.initWallet();

    window.addEventListener('walletConnected', () => verifyAccess());

    await verifyAccess();
});


async function verifyAccess() {
    const statusPanel = document.getElementById('admin-status-panel');
    const uploader    = document.getElementById('admin-uploader');

    const wallet = localStorage.getItem('walletAddress');

    if (!wallet) {
        statusPanel.classList.remove('success', 'error');
        statusPanel.innerHTML = `
            <div class="admin-denied">
                Connect an admin wallet to continue.
            </div>
        `;
        uploader.style.display = 'none';
        return;
    }

    const supabaseClient = window.getSupabaseClient();

    try {
        // Ask the server for bank stats. is_trivia_admin check is baked in;
        // "Not authorized" means this wallet isn't in the admin list.
        const { data: stats, error } = await supabaseClient.rpc(
            'trivia_question_stats',
            { p_admin_wallet: wallet }
        );

        if (error) {
            if ((error.message || '').toLowerCase().includes('not authorized')) {
                statusPanel.classList.remove('success');
                statusPanel.classList.add('error');
                statusPanel.innerHTML = `
                    <div class="admin-denied">
                        This wallet is not authorized for admin access.
                    </div>
                `;
                uploader.style.display = 'none';
                return;
            }
            throw error;
        }

        adminWallet = wallet;

        statusPanel.classList.add('success');
        statusPanel.classList.remove('error');
        statusPanel.innerHTML = renderStatsPanel(stats);

        uploader.style.display = '';
        wireUploader();

    } catch (err) {
        console.error('Admin access error:', err);
        statusPanel.classList.add('error');
        statusPanel.innerHTML = `
            <div class="admin-denied">
                Failed to reach the server. Try refreshing.
            </div>
        `;
    }
}


function renderStatsPanel(stats) {
    const unused = stats.unused || 0;
    const used   = stats.used   || 0;
    const total  = stats.total  || 0;
    const weeks  = stats.weeks_remaining || 0;
    const weeksClass = weeks < 5 ? 'warn' : 'neutral';

    return `
        <h2 class="admin-section-title">Question Bank</h2>
        <div class="admin-stats-grid">
            <div class="admin-stat">
                <div class="admin-stat-label">Total</div>
                <div class="admin-stat-value neutral">${total.toLocaleString()}</div>
            </div>
            <div class="admin-stat">
                <div class="admin-stat-label">Unused</div>
                <div class="admin-stat-value">${unused.toLocaleString()}</div>
            </div>
            <div class="admin-stat">
                <div class="admin-stat-label">Used</div>
                <div class="admin-stat-value neutral">${used.toLocaleString()}</div>
            </div>
            <div class="admin-stat">
                <div class="admin-stat-label">Weeks Remaining</div>
                <div class="admin-stat-value ${weeksClass}">${weeks}</div>
            </div>
        </div>
    `;
}


// =============================================================================
// UPLOADER
// =============================================================================

function wireUploader() {
    const fileInput = document.getElementById('csv-file-input');
    const importBtn = document.getElementById('admin-import-btn');
    const cancelBtn = document.getElementById('admin-cancel-btn');

    // Avoid double-binding if verifyAccess is called more than once.
    if (fileInput.dataset.wired === '1') return;
    fileInput.dataset.wired = '1';

    fileInput.addEventListener('change', handleFileSelected);
    importBtn.addEventListener('click', handleImport);
    cancelBtn.addEventListener('click', resetUploader);
}


async function handleFileSelected(evt) {
    const file = evt.target.files && evt.target.files[0];
    if (!file) return;

    document.getElementById('csv-filename').textContent = file.name;
    document.getElementById('admin-result').style.display = 'none';

    try {
        let text = await file.text();

        // Strip UTF-8 BOM if present (Google Sheets / Excel love to add these).
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

        // Normalize smart quotes to straight quotes. Sonnet and Sheets can
        // produce " and " which break the CSV quoting rules.
        text = text
            .replace(/\u201C/g, '"')   // left double quote
            .replace(/\u201D/g, '"')   // right double quote
            .replace(/\u2018/g, "'")   // left single quote
            .replace(/\u2019/g, "'");  // right single quote

        // Surface empty file case cleanly.
        if (!text.trim()) {
            showParseError('The file appears to be empty.');
            return;
        }

        const parsed = parseCSV(text);

        if (parsed.error) {
            showParseError(parsed.error);
            return;
        }

        if (!parsed.rows || parsed.rows.length === 0) {
            showParseError('The file was parsed but no data rows were found. Is the header row the only row?');
            return;
        }

        validateAndShow(parsed.rows);

    } catch (err) {
        console.error('File read/parse error:', err);
        showParseError('Could not read the file: ' + (err.message || String(err)));
    }
}

function showParseError(message) {
    const preview = document.getElementById('admin-preview');
    const actions = document.getElementById('admin-actions');
    preview.style.display = '';
    actions.style.display = 'none';
    preview.innerHTML = `
        <div class="admin-preview-summary">
            <strong class="err">Could not parse CSV</strong>
        </div>
        <div class="admin-preview-list">
            <div class="admin-preview-row invalid">
                <span class="row-error">${escapeHTML(message)}</span>
            </div>
            <div class="admin-preview-row" style="border-left-color:#444;color:#888;">
                Tip: open your CSV in a plain-text editor and paste the first 3 rows back to Claude for diagnosis.
            </div>
        </div>
    `;
}


function validateAndShow(rows) {
    const valid = [];
    const invalid = [];

    rows.forEach((cols, idx) => {
        // idx 0 is the header row (if present) — handled by the parser's detection.
        // But we still defensively skip any row whose first cell equals "question_text".
        if (cols.length === 1 && cols[0].trim() === '') return;

        if (cols.length < 6) {
            invalid.push({
                row: idx + 1,
                reason: `Expected 6 columns, found ${cols.length}`,
                raw: cols.join(' | ')
            });
            return;
        }

        const [question_text, option_a, option_b, option_c, option_d, correct_answer] = cols.map(s => s.trim());
        const letter = (correct_answer || '').toUpperCase();

        if (!question_text) {
            invalid.push({ row: idx + 1, reason: 'Empty question text', raw: cols.join(' | ') });
            return;
        }
        if (!option_a || !option_b || !option_c || !option_d) {
            invalid.push({ row: idx + 1, reason: 'One or more options are empty', raw: cols.join(' | ') });
            return;
        }
        if (!['A', 'B', 'C', 'D'].includes(letter)) {
            invalid.push({
                row: idx + 1,
                reason: `correct_answer must be A/B/C/D (got "${correct_answer}")`,
                raw: cols.join(' | ')
            });
            return;
        }

        valid.push({
            row: idx + 1,
            data: {
                question_text,
                option_a, option_b, option_c, option_d,
                correct_answer: letter
            }
        });
    });

    parsedRows = { valid, invalid };
    showPreview(valid, invalid);
}


function showPreview(valid, invalid) {
    const preview = document.getElementById('admin-preview');
    const actions = document.getElementById('admin-actions');

    const okCount  = valid.length;
    const errCount = invalid.length;

    let html = `
        <div class="admin-preview-summary">
            <strong class="ok">${okCount} valid</strong>
            ${errCount > 0 ? ` &middot; <strong class="err">${errCount} with errors</strong>` : ''}
        </div>
        <div class="admin-preview-list">
    `;

    // Show first 5 valid rows as a sanity check.
    const validPreview = valid.slice(0, 5);
    validPreview.forEach(v => {
        html += `
            <div class="admin-preview-row valid">
                <span class="row-label">Row ${v.row}:</span>
                ${escapeHTML(v.data.question_text.slice(0, 110))}${v.data.question_text.length > 110 ? '…' : ''}
                <span style="color:#888;"> (answer: ${v.data.correct_answer})</span>
            </div>
        `;
    });
    if (valid.length > validPreview.length) {
        html += `
            <div class="admin-preview-row" style="border-left-color:#444;color:#888;">
                + ${valid.length - validPreview.length} more valid rows not shown
            </div>
        `;
    }

    // Show all invalid rows — user needs to know about every problem.
    invalid.forEach(inv => {
        html += `
            <div class="admin-preview-row invalid">
                <span class="row-label">Row ${inv.row}:</span>
                ${escapeHTML((inv.raw || '').slice(0, 110))}
                <span class="row-error">${escapeHTML(inv.reason)}</span>
            </div>
        `;
    });

    html += '</div>';
    preview.innerHTML = html;
    preview.style.display = '';

    const importBtn = document.getElementById('admin-import-btn');
    importBtn.disabled = okCount === 0;
    importBtn.textContent = okCount === 0
        ? 'No valid rows to import'
        : `Import ${okCount} Valid Row${okCount === 1 ? '' : 's'}`;

    actions.style.display = '';
}


async function handleImport() {
    if (!parsedRows || parsedRows.valid.length === 0) return;

    const importBtn = document.getElementById('admin-import-btn');
    const cancelBtn = document.getElementById('admin-cancel-btn');
    const result    = document.getElementById('admin-result');

    importBtn.disabled = true;
    cancelBtn.disabled = true;
    importBtn.textContent = 'Importing...';

    const payload = parsedRows.valid.map(v => v.data);
    const supabaseClient = window.getSupabaseClient();

    try {
        const { data, error } = await supabaseClient.rpc('import_trivia_questions', {
            p_admin_wallet: adminWallet,
            p_rows: payload
        });

        if (error) throw error;

        const inserted = data.inserted || 0;
        const skipped  = data.skipped  || 0;
        const errors   = Array.isArray(data.errors) ? data.errors : [];

        result.classList.remove('error');
        result.classList.add('success');
        result.style.display = '';
        result.innerHTML = `
            <strong>Import complete.</strong><br>
            Inserted: <strong style="color:#55ff99;">${inserted}</strong><br>
            Skipped (duplicates): ${skipped}
            ${errors.length ? `<br>Rows that errored server-side: ${errors.length}` : ''}
        `;

        // Refresh bank stats.
        const { data: stats } = await supabaseClient.rpc('trivia_question_stats', {
            p_admin_wallet: adminWallet
        });
        if (stats) {
            document.getElementById('admin-status-panel').innerHTML = renderStatsPanel(stats);
        }

        // Reset form for the next batch.
        resetUploader(false);

    } catch (err) {
        console.error('Import failed:', err);
        result.classList.add('error');
        result.classList.remove('success');
        result.style.display = '';
        result.innerHTML = `
            <strong>Import failed.</strong><br>
            ${escapeHTML(err.message || 'Unknown error')}
        `;
    } finally {
        importBtn.disabled = false;
        cancelBtn.disabled = false;
    }
}


function resetUploader(clearFilename = true) {
    parsedRows = null;
    document.getElementById('admin-preview').style.display = 'none';
    document.getElementById('admin-actions').style.display = 'none';
    document.getElementById('csv-file-input').value = '';
    if (clearFilename) {
        document.getElementById('csv-filename').textContent = 'No file selected';
        document.getElementById('admin-result').style.display = 'none';
    }
}


// =============================================================================
// CSV PARSER
// Handles double-quoted fields, escaped quotes (""), commas inside quoted
// fields, and CRLF/LF line endings. Also auto-detects and skips a header
// row if the first line starts with "question_text".
// =============================================================================

function parseCSV(text) {
    if (!text || !text.trim()) return { error: 'File is empty' };

    // Normalize line endings.
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    const rows = [];
    let current = [];
    let field = '';
    let inQuotes = false;
    let i = 0;

    while (i < normalized.length) {
        const ch = normalized[i];

        if (inQuotes) {
            if (ch === '"') {
                if (normalized[i + 1] === '"') {
                    field += '"';
                    i += 2;
                    continue;
                }
                inQuotes = false;
                i++;
                continue;
            }
            field += ch;
            i++;
            continue;
        }

        if (ch === '"') {
            inQuotes = true;
            i++;
            continue;
        }
        if (ch === ',') {
            current.push(field);
            field = '';
            i++;
            continue;
        }
        if (ch === '\n') {
            current.push(field);
            if (current.some(c => c !== '')) rows.push(current);
            current = [];
            field = '';
            i++;
            continue;
        }

        field += ch;
        i++;
    }

    // Flush last field/row (file without trailing newline).
    if (field !== '' || current.length > 0) {
        current.push(field);
        if (current.some(c => c !== '')) rows.push(current);
    }

    if (rows.length === 0) return { error: 'No rows found' };

    // Skip header row if present.
    const firstCellLower = (rows[0][0] || '').trim().toLowerCase();
    if (firstCellLower === 'question_text' || firstCellLower === 'question') {
        rows.shift();
    }

    if (rows.length === 0) return { error: 'No data rows found (only a header)' };

    return { rows };
}


function escapeHTML(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[c]));
}
