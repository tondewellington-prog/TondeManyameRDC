// ============================================
// PLAN APPRAISAL FORM - JAVASCRIPT LOGIC
// ============================================

// ============================================
// SUPABASE CONFIGURATION
// ============================================
var SUPABASE_URL = 'https://ocojsigqagaehlebubdw.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_njwmRaZK-bnzut7bZPDpNQ_0VolCv-C';

var supabaseClient = null;
var currentStaffUser = sessionStorage.getItem('staffEmail');
var currentStaffName = sessionStorage.getItem('staffDisplayName');
var currentStaffUserId = sessionStorage.getItem('staffUserId');
var currentStaffRole = 'building_inspector';

var appraisalId = null;

// Client View Detection
var isClientView = new URLSearchParams(window.location.search).get('client_view') === 'true';
var clientAppraisalId = new URLSearchParams(window.location.search).get('id');

var uploadedFiles = {
    planFileUrl: null,
    planFilePath: null,
    leaseFileUrl: null,
    leaseFilePath: null,
    architectureCertUrl: null,
    architectureCertPath: null,
    planApprovalReceiptUrl: null,
    planApprovalReceiptPath: null,
    healthFormUrl: null,
    healthFormPath: null,
    ratesStatementUrl: null,
    ratesStatementPath: null
};

// ============================================
// QUESTIONS DATA
// ============================================
var questions = [{
    section: '1',
    sectionLabel: 'GENERAL',
    items: [
        { id: '1a', text: 'Stand No corresponding to owner' },
        { id: '1b', text: 'External wall thickness' }
    ]
}, {
    section: '2',
    sectionLabel: 'SITE PLAN',
    items: [
        { id: '2a', text: 'North sign' },
        { id: '2b', text: 'Building lines' },
        { id: '2c', text: 'Access roads' },
        { id: '2d', text: 'Surrounding features e.g. other stands' },
        { id: '2e', text: 'Drainage - disposal facility, direction of flow etc' },
        { id: '2f', text: 'Stand dimensions' },
        { id: '2g', text: 'Shading - proposed building existing one' }
    ]
}, {
    section: '3',
    sectionLabel: 'SECTION',
    items: [
        { id: '3a', text: 'Roof pitch' },
        { id: '3b', text: 'Lintels' },
        { id: '3c', text: 'Concrete slab' },
        { id: '3d', text: 'Hard core' },
        { id: '3e', text: 'Minimum foundation depth' },
        { id: '3f', text: 'Section to correspond with the floor plan' },
        { id: '3g', text: 'Rain water disposal facility' }
    ]
}, {
    section: '4',
    sectionLabel: 'FLOOR PLAN / ELEVATIONS',
    items: [
        { id: '4a', text: 'Indicate window type' },
        { id: '4b', text: 'Indicate air bricks' },
        { id: '4c', text: 'Floor plan area requirements' },
        { id: '4d', text: 'Lettering of rooms' },
        { id: '4e', text: 'Dimensions e.g overall dimension' },
        { id: '4f', text: 'Floor plan corresponding to elevation site-plan' },
        { id: '4g', text: 'Check minimum/maximum building coverage on stand' },
        { id: '4h', text: 'Provide sink, whb, wc, bath, show correct positions' },
        { id: '4i', text: 'Minimum width of passage' },
        { id: '4j', text: 'Sections to be taken across a window opening' },
        { id: '4k', text: 'Window opening to be 10% floor area' },
        { id: '4l', text: 'Drain gradient to be within 1:40' }
    ]
}, {
    section: '5',
    sectionLabel: 'OTHERS',
    items: [
        { id: '5a', text: 'ARCHITECT\'S DETAILS' }
    ]
}, {
    section: '6',
    sectionLabel: 'SIGNED',
    items: [
        { id: '6a', text: 'ASSESSMENT DATE' }
    ]
}, {
    section: '7',
    sectionLabel: 'APPROVED',
    items: [
        { id: '7a', text: 'FINAL APPROVAL' }
    ]
}];

// ============================================
// STATE MANAGEMENT
// ============================================
var appraisalState = {
    answers: {},
    comments: {},
    hod_approved: false,
    ceo_approved: false,
    status: 'building_inspector',
    inspector_signed: false,
    tech_signed: false,
    planner_signed: false,
    inspector_signature: null,
    tech_signature: null,
    planner_signature: null
};

var canvases = { inspector: null, tech: null, planner: null };
var ctxs = { inspector: null, tech: null, planner: null };
var drawing = { inspector: false, tech: false, planner: false };

// ============================================
// SUPABASE INITIALIZATION
// ============================================
function initSupabase() {
    if (!supabaseClient) {
        var provider = window.supabase || (window.supabaseJS ? window.supabaseJS : null);
        if (provider && provider.createClient) {
            supabaseClient = provider.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log("Supabase initialized");
        } else {
            console.error("Supabase script not loaded");
        }
    }
    return supabaseClient;
}

// ============================================
// STAFF FUNCTIONS
// ============================================
async function fetchUserRoleAndName(userId) {
    if (!userId) {
        console.warn('No userId provided to fetchUserRoleAndName');
        return { role: 'building_inspector', name: '' };
    }
    
    try {
        var { data, error } = await supabaseClient
            .from('profiles')
            .select('full_name, role')
            .eq('id', userId)
            .maybeSingle();

        if (error) {
            console.error('Error fetching profile:', error);
            return { role: 'building_inspector', name: '' };
        }

        if (data) {
            return {
                role: data.role || 'building_inspector',
                name: data.full_name || ''
            };
        }
        console.log('No profile found for userId:', userId);
        return { role: 'building_inspector', name: '' };
    } catch (e) {
        console.error('Error:', e);
        return { role: 'building_inspector', name: '' };
    }
}

function getStaffRoleDisplay(role) {
    var roleMap = {
        'building_inspector': 'Building Inspector',
        'planning_tech': 'Planning Technician',
        'district_planner': 'District Planner'
    };
    return roleMap[role] || 'Building Inspector';
}

function getRoleBadgeClass(role) {
    var roleMap = {
        'building_inspector': 'role-inspector',
        'planning_tech': 'role-tech',
        'district_planner': 'role-planner'
    };
    return roleMap[role] || 'role-inspector';
}

async function checkStaffLogin() {
    if (!currentStaffUser || !currentStaffName || !currentStaffUserId) {
        var infoSection = document.getElementById('staffInfoSection');
        if (infoSection) {
            infoSection.innerHTML = '<div class="error">Please login first. <a href="index.html">Go to Login</a></div>';
        }
        return false;
    }

    initSupabase();
    if (!supabaseClient) {
        var infoSection = document.getElementById('staffInfoSection');
        if (infoSection) {
            infoSection.innerHTML = '<div class="error">Database connection error. Please refresh.</div>';
        }
        return false;
    }

    try {
        var profile = await fetchUserRoleAndName(currentStaffUserId);
        currentStaffRole = profile.role || 'building_inspector';
        if (profile.name) {
            currentStaffName = profile.name;
            sessionStorage.setItem('staffDisplayName', currentStaffName);
        }
        sessionStorage.setItem('staffRole', currentStaffRole);
    } catch (e) {
        console.error('Error fetching role:', e);
        currentStaffRole = sessionStorage.getItem('staffRole') || 'building_inspector';
    }

    var nameEl = document.getElementById('staffName');
    var badge = document.getElementById('staffRoleBadge');
    
    if (nameEl) nameEl.textContent = currentStaffName;
    if (badge) {
        badge.textContent = getStaffRoleDisplay(currentStaffRole);
        badge.className = 'role-badge ' + getRoleBadgeClass(currentStaffRole);
    }
    return true;
}

function staffLogout() {
    if (supabaseClient) supabaseClient.auth.signOut();
    sessionStorage.removeItem('staffEmail');
    sessionStorage.removeItem('staffDisplayName');
    sessionStorage.removeItem('staffRole');
    sessionStorage.removeItem('staffUserId');
    window.location.href = 'index.html';
}

// ============================================
// FILE UPLOAD HANDLING
// ============================================
function handleFileSelect(event, displayId) {
    var file = event.target.files[0];
    if (file) {
        document.getElementById(displayId).textContent = file.name;
    }
}

// ============================================
// START APPRAISAL
// ============================================
async function startAppraisal() {
    var ownerName = document.getElementById('ownerName').value.trim();
    var zone = document.getElementById('zone').value.trim();
    var location = document.getElementById('location').value.trim();
    var standNumber = document.getElementById('standNumber').value.trim();
    var contact = document.getElementById('contact').value.trim();
    var sex = document.getElementById('sex').value.trim();
    
    var planFileInput = document.getElementById('planFileInput');
    var leaseFileInput = document.getElementById('leaseFileInput');
    var architectureCertInput = document.getElementById('architectureCertInput');
    var planApprovalReceiptInput = document.getElementById('planApprovalReceiptInput');
    var healthFormInput = document.getElementById('healthFormInput');
    var ratesStatementInput = document.getElementById('ratesStatementInput');

    if (!ownerName || !zone || !location || !standNumber) {
        showError('Please fill in all customer details.');
        return;
    }

    if (!contact) {
        showError('Please provide a client email.');
        return;
    }

    if (!sex) {
        showError('Please select the sex of the applicant.');
        return;
    }

    if (!planFileInput.files || planFileInput.files.length === 0) { showError('Please upload the building plan (PDF).'); return; }
    if (!leaseFileInput.files || leaseFileInput.files.length === 0) { showError('Please upload the lease agreement (PDF).'); return; }
    if (!architectureCertInput.files || architectureCertInput.files.length === 0) { showError('Please upload the architecture certificate (PDF).'); return; }
    if (!planApprovalReceiptInput.files || planApprovalReceiptInput.files.length === 0) { showError('Please upload the plan approval receipt (PDF).'); return; }
    if (!healthFormInput.files || healthFormInput.files.length === 0) { showError('Please upload the health form (PDF).'); return; }
    if (!ratesStatementInput.files || ratesStatementInput.files.length === 0) { showError('Please upload the rates statement (PDF).'); return; }

    var files = [planFileInput.files[0], leaseFileInput.files[0], architectureCertInput.files[0], planApprovalReceiptInput.files[0], healthFormInput.files[0], ratesStatementInput.files[0]];

    for (var i = 0; i < files.length; i++) {
        if (files[i].type !== 'application/pdf') {
            showError('All files must be PDF format. Please check: ' + files[i].name);
            return;
        }
    }

    initSupabase();
    if (!supabaseClient) { showError('Database connection error. Please refresh.'); return; }

    hideError();
    showLoading('Uploading files and creating appraisal...');

    try {
        var appraisalNumber = 'APR-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100);
        
        var planFile = planFileInput.files[0];
        var leaseFile = leaseFileInput.files[0];
        var archCertFile = architectureCertInput.files[0];
        var planApprovalReceiptFile = planApprovalReceiptInput.files[0];
        var healthFormFile = healthFormInput.files[0];
        var ratesStatementFile = ratesStatementInput.files[0];

        var planPath = 'plan_appraisals/' + appraisalNumber + '_plan_' + planFile.name;
        var { data: planUpload, error: planError } = await supabaseClient.storage.from('plan-uploads').upload(planPath, planFile, { cacheControl: '3600', upsert: false });
        if (planError) throw planError;
        var { data: planUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(planPath);

        var leasePath = 'plan_appraisals/' + appraisalNumber + '_lease_' + leaseFile.name;
        var { data: leaseUpload, error: leaseError } = await supabaseClient.storage.from('plan-uploads').upload(leasePath, leaseFile, { cacheControl: '3600', upsert: false });
        if (leaseError) throw leaseError;
        var { data: leaseUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(leasePath);

        var archCertPath = 'plan_appraisals/' + appraisalNumber + '_archcert_' + archCertFile.name;
        var { data: archCertUpload, error: archCertError } = await supabaseClient.storage.from('plan-uploads').upload(archCertPath, archCertFile, { cacheControl: '3600', upsert: false });
        if (archCertError) throw archCertError;
        var { data: archCertUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(archCertPath);

        var planApprovalReceiptPath = 'plan_appraisals/' + appraisalNumber + '_planapprovalreceipt_' + planApprovalReceiptFile.name;
        var { data: planApprovalReceiptUpload, error: planApprovalReceiptError } = await supabaseClient.storage.from('plan-uploads').upload(planApprovalReceiptPath, planApprovalReceiptFile, { cacheControl: '3600', upsert: false });
        if (planApprovalReceiptError) throw planApprovalReceiptError;
        var { data: planApprovalReceiptUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(planApprovalReceiptPath);

        var healthFormPath = 'plan_appraisals/' + appraisalNumber + '_health_' + healthFormFile.name;
        var { data: healthFormUpload, error: healthFormError } = await supabaseClient.storage.from('plan-uploads').upload(healthFormPath, healthFormFile, { cacheControl: '3600', upsert: false });
        if (healthFormError) throw healthFormError;
        var { data: healthFormUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(healthFormPath);

        var ratesStatementPath = 'plan_appraisals/' + appraisalNumber + '_ratesstatement_' + ratesStatementFile.name;
        var { data: ratesStatementUpload, error: ratesStatementError } = await supabaseClient.storage.from('plan-uploads').upload(ratesStatementPath, ratesStatementFile, { cacheControl: '3600', upsert: false });
        if (ratesStatementError) throw ratesStatementError;
        var { data: ratesStatementUrlData } = supabaseClient.storage.from('plan-uploads').getPublicUrl(ratesStatementPath);

        var { data: appraisalData, error: insertError } = await supabaseClient
            .from('plan_appraisals')
            .insert([{
                appraisal_number: appraisalNumber,
                owner_name: ownerName,
                zone: zone,
                location: location,
                stand_number: standNumber,
                contact: contact,
                sex: sex,
                plan_file_url: planUrlData.publicUrl,
                plan_file_path: planPath,
                lease_file_url: leaseUrlData.publicUrl,
                lease_file_path: leasePath,
                architecture_cert_url: archCertUrlData.publicUrl,
                architecture_cert_path: archCertPath,
                plan_approval_receipt_url: planApprovalReceiptUrlData.publicUrl,
                plan_approval_receipt_path: planApprovalReceiptPath,
                health_form_url: healthFormUrlData.publicUrl,
                health_form_path: healthFormPath,
                rates_statement_url: ratesStatementUrlData.publicUrl,
                rates_statement_path: ratesStatementPath,
                status: 'building_inspector',
                answers: {},
                comments: {},
                created_by_email: currentStaffUser,
                created_by_name: currentStaffName
            }])
            .select()
            .single();

        if (insertError) throw insertError;

        appraisalId = appraisalData.id;

        document.getElementById('stepDetails').classList.add('hidden');
        document.getElementById('stepAppraisal').classList.remove('hidden');

        document.getElementById('displayOwnerName').textContent = ownerName;
        document.getElementById('displayZone').textContent = zone;
        document.getElementById('displayLocation').textContent = location;
        document.getElementById('displayStandNumber').textContent = standNumber;
        document.getElementById('displayContact').textContent = contact;
        document.getElementById('displaySex').textContent = sex;
        
        document.getElementById('displayPlanFile').textContent = planFile.name;
        document.getElementById('displayLeaseFile').textContent = leaseFile.name;
        document.getElementById('displayArchCertFile').textContent = archCertFile.name;
        document.getElementById('displayPlanApprovalReceiptFile').textContent = planApprovalReceiptFile.name;
        document.getElementById('displayHealthFormFile').textContent = healthFormFile.name;
        document.getElementById('displayRatesStatementFile').textContent = ratesStatementFile.name;
        document.getElementById('displayAppraisalNumber').textContent = appraisalNumber;

        renderAppraisalTable();
        initializeCanvases();

        hideLoading();
        showSuccess('Appraisal created successfully! All documents uploaded.');

    } catch (error) {
        console.error('Error:', error);
        hideLoading();
        showError('Error creating appraisal: ' + error.message);
    }
}

// ============================================
// RENDER APPRAISAL TABLE
// ============================================
function renderAppraisalTable() {
    var tbody = document.getElementById('appraisalTableBody');
    tbody.innerHTML = '';

    var role = currentStaffRole;

    questions.forEach(function(section) {
        var headerRow = document.createElement('tr');
        headerRow.className = 'section-header';
        headerRow.innerHTML = `<td colspan="5"><strong>${section.section}. ${section.sectionLabel}</strong></td>`;
        tbody.appendChild(headerRow);

        section.items.forEach(function(item) {
            var row = document.createElement('tr');

            var idCell = document.createElement('td');
            idCell.textContent = item.id;
            row.appendChild(idCell);

            var qCell = document.createElement('td');
            qCell.textContent = item.text;
            if (item.id.includes('.')) { qCell.style.paddingLeft = '30px'; }
            row.appendChild(qCell);

            var inspectorCell = document.createElement('td');
            inspectorCell.innerHTML = generateColumnHTML(item.id, 'building_inspector', role);
            row.appendChild(inspectorCell);

            var techCell = document.createElement('td');
            techCell.innerHTML = generateColumnHTML(item.id, 'planning_tech', role);
            row.appendChild(techCell);

            var plannerCell = document.createElement('td');
            plannerCell.innerHTML = generateColumnHTML(item.id, 'district_planner', role);
            row.appendChild(plannerCell);

            tbody.appendChild(row);
        });
    });

    addSignatureRows(tbody);
    bindYesNoEvents();
    
    checkForIssues();
}

function generateColumnHTML(itemId, columnRole, currentRole) {
    var canEdit = false;

    if (currentRole === 'building_inspector' && columnRole === 'building_inspector') {
        canEdit = true;
    } else if (currentRole === 'planning_tech' && (columnRole === 'building_inspector' || columnRole === 'planning_tech')) {
        canEdit = true;
    } else if (currentRole === 'district_planner') {
        canEdit = true;
    }

    var key = itemId + '_' + columnRole;
    var value = appraisalState.answers[key] || '';
    var comment = appraisalState.comments[key] || '';

    var html = '<div style="display:flex;flex-direction:column;gap:3px;">';
    html += '<div style="display:flex;gap:5px;justify-content:center;">';

    if (canEdit) {
        html += `<button class="yn-btn yes-btn ${value === 'yes' ? 'active-yes' : ''}" data-item="${itemId}" data-column="${columnRole}" data-value="yes" style="padding:3px 12px; border:1px solid #ddd; border-radius:4px; cursor:pointer; font-size:11px; background:${value === 'yes' ? '#28a745' : 'white'}; color:${value === 'yes' ? 'white' : '#333'};">Yes</button>`;
        html += `<button class="yn-btn no-btn ${value === 'no' ? 'active-no' : ''}" data-item="${itemId}" data-column="${columnRole}" data-value="no" style="padding:3px 12px; border:1px solid #ddd; border-radius:4px; cursor:pointer; font-size:11px; background:${value === 'no' ? '#dc3545' : 'white'}; color:${value === 'no' ? 'white' : '#333'};">No</button>`;
    } else {
        html += `<span style="font-size:11px;color:#666;padding:3px 12px;border:1px solid #ddd;border-radius:4px;background:#f8f9fa;">${value === 'yes' ? 'Yes' : value === 'no' ? 'No' : '---'}</span>`;
    }

    html += '</div>';

    if (value === 'no' || comment) {
        var displayValue = value === 'no' ? 'No' : (value === 'yes' ? 'Yes' : '---');
        html += `<div class="comment-small" style="margin-top:4px;border-top:1px solid #eee;padding-top:4px;">`;
        html += `<span style="font-size:6pt;color:#999;">Comment ${displayValue}:</span>`;
        if (canEdit) {
            html += `<textarea class="comment-textarea" data-item="${itemId}" data-column="${columnRole}" placeholder="Reason for No..." style="font-size:7pt; padding:2px 4px; min-height:20px; border:none; background:transparent; width:100%; resize:none;">${comment}</textarea>`;
        } else {
            html += `<div style="font-size:6pt;color:#555;word-wrap:break-word;">${comment || '---'}</div>`;
        }
        html += `</div>`;
    }

    html += '</div>';
    return html;
}

function addSignatureRows(tbody) {
    var row6 = document.createElement('tr');
    row6.innerHTML = `
        <td>6</td>
        <td><strong>SIGNED</strong></td>
        <td id="inspectorSignedCell">${appraisalState.inspector_signed ? 'Signed' : 'Pending'}</td>
        <td id="techSignedCell">${appraisalState.tech_signed ? 'Signed' : 'Pending'}</td>
        <td id="plannerSignedCell">${appraisalState.planner_signed ? 'Signed' : 'Pending'}</td>
    `;
    tbody.appendChild(row6);

    var row7 = document.createElement('tr');
    row7.innerHTML = `
        <td>7</td>
        <td><strong>APPROVED</strong></td>
        <td>${appraisalState.hod_approved ? 'Yes' : '---'}</td>
        <td>${appraisalState.ceo_approved ? 'Yes' : '---'}</td>
        <td id="finalApprovedCell">${appraisalState.status === 'failed' ? 'FAILED' : (appraisalState.planner_signed && appraisalState.ceo_approved ? 'APPROVED' : 'Pending')}</td>
    `;
    tbody.appendChild(row7);
}

// ============================================
// BIND YES/NO EVENTS
// ============================================
function bindYesNoEvents() {
    var buttons = document.querySelectorAll('.yn-btn');
    buttons.forEach(function(btn) {
        btn.onclick = function(e) {
            e.preventDefault();
            var itemId = this.getAttribute('data-item');
            var columnRole = this.getAttribute('data-column');
            var value = this.getAttribute('data-value');
            setAnswer(itemId, columnRole, value);
        };
    });

    var textareas = document.querySelectorAll('.comment-textarea');
    textareas.forEach(function(ta) {
        ta.oninput = function() {
            var itemId = this.getAttribute('data-item');
            var columnRole = this.getAttribute('data-column');
            setComment(itemId, columnRole, this.value);
        };
    });
}

// ============================================
// ANSWER AND COMMENT FUNCTIONS
// ============================================
function setAnswer(itemId, columnRole, value) {
    var key = itemId + '_' + columnRole;
    
    if (appraisalState.answers[key] === value) {
        appraisalState.answers[key] = '';
    } else {
        appraisalState.answers[key] = value;
    }
    
    renderAppraisalTable();
    // REMOVED saveAppraisalState() FROM HERE
}

function setComment(itemId, columnRole, value) {
    var key = itemId + '_' + columnRole;
    appraisalState.comments[key] = value;
    // REMOVED saveAppraisalState() FROM HERE
}

// ============================================
// SAVE STATE TO SUPABASE
// ============================================
async function saveAppraisalState() {
    if (!appraisalId || !supabaseClient) return;

    try {
        var { error } = await supabaseClient
            .from('plan_appraisals')
            .update({
                answers: appraisalState.answers,
                comments: appraisalState.comments,
                hod_approved: appraisalState.hod_approved,
                ceo_approved: appraisalState.ceo_approved,
                inspector_signed: appraisalState.inspector_signed,
                tech_signed: appraisalState.tech_signed,
                planner_signed: appraisalState.planner_signed,
                status: appraisalState.status,
                updated_at: new Date().toISOString()
            })
            .eq('id', appraisalId);

        if (error) {
            console.error('Save error:', error);
        }
    } catch (e) {
        console.error('Save error:', e);
    }
}

// ============================================
// CANVAS INITIALIZATION
// ============================================
function initializeCanvases() {
    var canvasIds = ['inspector', 'tech', 'planner'];

    canvasIds.forEach(function(id) {
        var canvas = document.getElementById(id + 'Canvas');
        if (!canvas) return;

        var container = canvas.parentElement;
        var containerWidth = container.clientWidth || 200;
        canvas.width = Math.min(200, containerWidth - 20);
        canvas.height = 80;

        var ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';

        canvases[id] = canvas;
        ctxs[id] = ctx;
        drawing[id] = false;

        if (appraisalState[id + '_signature']) {
            var img = new Image();
            img.onload = function() {
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = appraisalState[id + '_signature'];
        }

        canvas.addEventListener('mousedown', function(e) { startDrawing(e, id); });
        canvas.addEventListener('mousemove', function(e) { draw(e, id); });
        canvas.addEventListener('mouseup', function(e) { stopDrawing(e, id); });
        canvas.addEventListener('mouseleave', function(e) { stopDrawing(e, id); });

        canvas.addEventListener('touchstart', function(e) { startDrawing(e, id); }, { passive: false });
        canvas.addEventListener('touchmove', function(e) { draw(e, id); }, { passive: false });
        canvas.addEventListener('touchend', function(e) { stopDrawing(e, id); }, { passive: false });
    });
}

function getCanvasCoords(e, canvas) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;

    var clientX, clientY;
    if (e.touches) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }

    var x = (clientX - rect.left) * scaleX;
    var y = (clientY - rect.top) * scaleY;
    x = Math.max(0, Math.min(canvas.width, x));
    y = Math.max(0, Math.min(canvas.height, y));
    return { x: x, y: y };
}

function startDrawing(e, id) {
    var canvas = canvases[id];
    if (!canvas) return;
    var ctx = ctxs[id];
    var pos = getCanvasCoords(e, canvas);
    drawing[id] = true;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    e.preventDefault();
}

function draw(e, id) {
    if (!drawing[id]) return;
    var canvas = canvases[id];
    if (!canvas) return;
    var ctx = ctxs[id];
    var pos = getCanvasCoords(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    e.preventDefault();
}

function stopDrawing(e, id) {
    drawing[id] = false;
    ctxs[id].beginPath();
}

function clearSignature(id) {
    var canvas = canvases[id];
    if (!canvas) return;
    var ctx = ctxs[id];
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    appraisalState[id + '_signature'] = null;
    updateSignatureStatus(id);
}

function getSignatureDataURL(id) {
    var canvas = canvases[id];
    if (!canvas) return null;
    var imageData = canvas.toDataURL('image/png');
    var pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    var blank = true;
    for (var i = 0; i < pixels.data.length; i += 4) {
        if (pixels.data[i] < 250 || pixels.data[i + 1] < 250 || pixels.data[i + 2] < 250) {
            blank = false;
            break;
        }
    }
    if (blank) return null;
    return imageData;
}

function updateSignatureStatus(id) {
    var statusMap = {
        'inspector': 'inspectorStatus',
        'tech': 'techStatus',
        'planner': 'plannerStatus'
    };
    var statusEl = document.getElementById(statusMap[id]);
    if (!statusEl) return;

    var hasSig = appraisalState[id + '_signature'];
    if (hasSig) {
        statusEl.innerHTML = 'Signature captured';
        statusEl.style.color = '#28a745';
    } else {
        statusEl.innerHTML = 'Awaiting signature';
        statusEl.style.color = '#666';
    }
}

// ============================================
// POPULATE CONSIDERATION SCHEDULE
// ============================================
async function populateConsiderationSchedule(appraisalId, appraisalData) {
    try {
        if (!supabaseClient) {
            console.error('Supabase not initialized');
            return null;
        }

        var { data: existing, error: checkError } = await supabaseClient
            .from('consideration_schedule')
            .select('id')
            .eq('appraisal_id', appraisalId)
            .maybeSingle();

        if (existing) {
            console.log('Consideration schedule already exists for this appraisal');
            return existing;
        }

        var now = new Date();
        var year = now.getFullYear();
        var month = String(now.getMonth() + 1).padStart(2, '0');
        var randomNum = String(Math.floor(Math.random() * 10000)).padStart(5, '0');
        var referenceNumber = 'CS-' + year + '-' + month + '-' + randomNum;
        
        var clientContact = appraisalData.contact || 'N/A';
        var clientSex = 'N/A';
        if (appraisalData.sex && appraisalData.sex !== '' && appraisalData.sex !== 'N/A' && appraisalData.sex !== 'null') {
            clientSex = appraisalData.sex;
        }

        var clientReceipt = 'N/A';
        if (appraisalData.receipt_number && appraisalData.receipt_number !== '' && appraisalData.receipt_number !== 'N/A' && appraisalData.receipt_number !== 'null') {
            clientReceipt = appraisalData.receipt_number;
        }

        var scheduleData = {
            appraisal_id: appraisalId,
            reference_number: referenceNumber,
            applicant_name: appraisalData.owner_name || 'N/A',
            property_address: appraisalData.location || appraisalData.stand_number || 'N/A',
            nature_of_development: 'Building Plan - ' + (appraisalData.zone || 'N/A'),
            date_of_approval: now.toISOString().split('T')[0],
            remarks: 'Approved - Ready for stamp',
            status: 'pending',
            contact: clientContact,
            sex: clientSex,
            payments: clientReceipt
        };

        var { data, error } = await supabaseClient
            .from('consideration_schedule')
            .insert([scheduleData])
            .select();

        if (error) {
            console.error('Error populating consideration schedule:', error);
            throw error;
        }

        return data ? data[0] : null;

    } catch (error) {
        console.error('Error in populateConsiderationSchedule:', error);
        throw error;
    }
}

// ============================================
// CHECK FOR ISSUES (ONLY CHECKS DISTRICT PLANNER)
// ============================================
function checkForIssues() {
    var hasIssues = false;
    
    for (var key in appraisalState.answers) {
        if (key.endsWith('_district_planner') && appraisalState.answers[key] === 'no') {
            hasIssues = true;
            break;
        }
    }
    
    if (!hasIssues) {
        for (var cKey in appraisalState.comments) {
            if (cKey.endsWith('_district_planner') && appraisalState.comments[cKey] && appraisalState.comments[cKey].trim() !== '') {
                hasIssues = true;
                break;
            }
        }
    }

    if (currentStaffRole === 'district_planner') {
        var btn = document.getElementById('btnPlanner');
        if (btn) {
            if (hasIssues) {
                btn.textContent = 'Send Results to Client (Failed)';
                btn.style.background = '#dc3545'; // Red for failed
                btn.style.color = 'white';
            } else {
                btn.textContent = 'Final Approval (District Planner)';
                btn.style.background = '#28a745'; // Green for success
                btn.style.color = 'white';
            }
        }
    }

    return hasIssues;
}

// ============================================
// SUBMIT APPROVALS
// ============================================
function submitInspectorApproval() {
    if (currentStaffRole !== 'building_inspector' && currentStaffRole !== 'planning_tech' && currentStaffRole !== 'district_planner') {
        showError('You do not have permission to submit as Building Inspector.');
        return;
    }

    var sig = getSignatureDataURL('inspector');
    if (!sig) {
        showError('Please provide your signature.');
        return;
    }

    var allAnswered = checkColumnAnswered('building_inspector');
    if (!allAnswered) {
        showError('Please answer all questions in the Building Inspector column.');
        return;
    }

    appraisalState.inspector_signed = true;
    appraisalState.inspector_signature = sig;
    appraisalState.status = 'planning_tech';

    saveAppraisalState();
    updateSignatureStatus('inspector');
    document.getElementById('inspectorSignedCell').innerHTML = 'Signed';
    document.getElementById('inspectorStatus').innerHTML = 'Submitted';

    showSuccess('Building Inspector approval submitted!');

    checkAllApproved();
}

function submitTechApproval() {
    if (currentStaffRole !== 'planning_tech' && currentStaffRole !== 'district_planner') {
        showError('You do not have permission to submit as Planning Technician.');
        return;
    }

    var sig = getSignatureDataURL('tech');
    if (!sig) {
        showError('Please provide your signature.');
        return;
    }

    var allAnswered = checkColumnAnswered('planning_tech');
    if (!allAnswered) {
        showError('Please answer all questions in the Planning Tech column.');
        return;
    }

    appraisalState.tech_signed = true;
    appraisalState.tech_signature = sig;
    appraisalState.status = 'district_planner';

    saveAppraisalState();
    updateSignatureStatus('tech');
    document.getElementById('techSignedCell').innerHTML = 'Signed';
    document.getElementById('techStatus').innerHTML = 'Submitted';

    showSuccess('Planning Technician approval submitted!');

    checkAllApproved();
}

async function submitPlannerApproval() {
    if (currentStaffRole !== 'district_planner') {
        showError('Only the District Planner can give final approval.');
        return;
    }

    var hasIssues = checkForIssues();
    var sig = getSignatureDataURL('planner');
    
    // Require signature ONLY if it's a clean approval
    if (!hasIssues && !sig) {
        showError('Please provide your signature for final approval.');
        return;
    }

    var allAnswered = checkColumnAnswered('district_planner');
    if (!allAnswered) {
        showError('Please answer all questions in the District Planner column.');
        return;
    }

    try {
        showLoading(hasIssues ? 'Sending results to client...' : 'Processing final approval...');

        appraisalState.planner_signed = hasIssues ? false : true; 
        appraisalState.planner_signature = sig;
        
        if (!hasIssues) {
            appraisalState.ceo_approved = true;
            appraisalState.hod_approved = true;
            appraisalState.status = 'approved';
        } else {
            appraisalState.status = 'failed'; // Set to failed
        }

        await saveAppraisalState();
        
        updateSignatureStatus('planner');
        document.getElementById('plannerSignedCell').innerHTML = hasIssues ? 'N/A' : 'Signed';
        document.getElementById('finalApprovedCell').innerHTML = hasIssues ? 'FAILED' : 'APPROVED';
        document.getElementById('plannerStatus').innerHTML = hasIssues ? 'Sent to Client' : 'Approved';

        var { data: appraisalData, error: fetchError } = await supabaseClient
            .from('plan_appraisals')
            .select('*')
            .eq('id', appraisalId)
            .single();

        if (fetchError) throw fetchError;

        if (!hasIssues) {
            var scheduleEntry = await populateConsiderationSchedule(appraisalId, appraisalData);
            if (scheduleEntry) {
                showSuccess('Final approval complete! Added to Consideration Schedule 261.');
            } else {
                showSuccess('Final approval complete!');
            }
            document.getElementById('downloadPdfBtn').style.display = 'inline-block';
        } else {
            showSuccess('Issues found. Results have been emailed to the client.');
            document.getElementById('appraisalStatusText').textContent = 'Status: FAILED';
            document.getElementById('appraisalStatusText').className = 'status-badge status-pending';
            document.getElementById('appraisalStatusText').style.background = '#dc3545';
            document.getElementById('appraisalStatusText').style.color = 'white';
        }

        // Send the email in BOTH scenarios
        sendClientEmail(appraisalData);
        sendApprovalEmails(hasIssues ? 'issues' : 'final');

    } catch (error) {
        console.error('Error in DP approval:', error);
        showError('Error processing approval: ' + error.message);
    }

    hideLoading();
}

function checkColumnAnswered(column) {
    var allItems = [];
    questions.forEach(function(section) {
        section.items.forEach(function(item) {
            allItems.push(item.id);
        });
    });

    var unanswered = [];
    allItems.forEach(function(itemId) {
        var key = itemId + '_' + column;
        if (!appraisalState.answers[key] || appraisalState.answers[key] === '') {
            var isApplicable = true;
            if (column === 'building_inspector') isApplicable = true;
            else if (column === 'planning_tech') isApplicable = true;
            else if (column === 'district_planner') isApplicable = true;

            if (isApplicable) {
                unanswered.push(itemId);
            }
        }
    });

    if (unanswered.length > 0) {
        console.log('Unanswered in ' + column + ':', unanswered);
        return false;
    }
    return true;
}

function checkAllApproved() {
    if (appraisalState.status === 'failed') {
        document.getElementById('appraisalStatusText').textContent = 'Status: FAILED';
        document.getElementById('appraisalStatusText').style.background = '#dc3545';
        document.getElementById('appraisalStatusText').style.color = 'white';
    } else if (appraisalState.inspector_signed && appraisalState.tech_signed && appraisalState.planner_signed) {
        document.getElementById('downloadPdfBtn').style.display = 'inline-block';
        document.getElementById('appraisalStatusText').textContent = 'Status: Fully Approved';
    } else if (appraisalState.inspector_signed && appraisalState.tech_signed) {
        document.getElementById('appraisalStatusText').textContent = 'Status: Waiting for District Planner';
    } else if (appraisalState.inspector_signed) {
        document.getElementById('appraisalStatusText').textContent = 'Status: Waiting for Planning Technician';
    } else {
        document.getElementById('appraisalStatusText').textContent = 'Status: Waiting for Building Inspector';
    }
}

// ============================================
// EMERGENCY ACCESS
// ============================================
var emergencyPassword = 'dp2024';

function showEmergencyModal() {
    if (currentStaffRole !== 'planning_tech') {
        showError('Only Planning Technicians can use emergency access.');
        return;
    }
    document.getElementById('emergencyModal').style.display = 'flex';
    document.getElementById('emergencyPassword').value = '';
    document.getElementById('emergencyError').classList.add('hidden');
}

function closeEmergencyModal() {
    document.getElementById('emergencyModal').style.display = 'none';
}

function verifyEmergencyPassword() {
    var password = document.getElementById('emergencyPassword').value.trim();
    var errorEl = document.getElementById('emergencyError');

    if (password === emergencyPassword) {
        currentStaffRole = 'district_planner';
        sessionStorage.setItem('staffRole', 'district_planner');

        var badge = document.getElementById('staffRoleBadge');
        badge.textContent = 'District Planner (Emergency)';
        badge.className = 'role-badge role-planner';

        closeEmergencyModal();
        showSuccess('Emergency access granted! You now have District Planner rights.');
        renderAppraisalTable();
        initializeCanvases();

        console.log('Emergency access used by:', currentStaffUser, 'at:', new Date().toISOString());
    } else {
        errorEl.classList.remove('hidden');
        errorEl.innerHTML = 'Incorrect emergency password.';
    }
}

// ============================================
// EMAIL NOTIFICATIONS
// ============================================
async function sendApprovalEmails(type) {
    console.log('Email notification sent for:', type);
}

async function sendClientEmail(appraisalData) {
    if (!appraisalData.contact || !appraisalData.contact.includes('@')) {
        console.warn('No valid client email provided.');
        return;
    }

    try {
        var response = await fetch('https://ocojsigqagaehlebubdw.supabase.co/functions/v1/notify-client', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
            },
            body: JSON.stringify({
                clientEmail: appraisalData.contact,
                ownerName: appraisalData.owner_name,
                appraisalNumber: appraisalData.appraisal_number,
                appraisalId: appraisalData.id
            })
        });

        var result = await response.json();
        if (result.success) {
            console.log('Client email sent successfully!');
        } else {
            console.error('Client email failed:', result.error);
        }
    } catch (error) {
        console.error('Error sending client email:', error);
    }
}

// ============================================
// DOWNLOAD FINAL PDF
// ============================================
function downloadFinalPDF() {
    if (appraisalState.status !== 'approved') {
        showError('The appraisal must be fully approved before downloading.');
        return;
    }

    showSuccess('PDF generation in progress...');

    setTimeout(function() {
        showSuccess('PDF generated successfully. (Demo)');
    }, 2000);
}

// ============================================
// UI HELPERS
// ============================================
function showError(msg) {
    var el = document.getElementById('errorDisplay');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.classList.add('error');
}

function hideError() {
    document.getElementById('errorDisplay').classList.add('hidden');
}

function showSuccess(msg) {
    var el = document.getElementById('successDisplay');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.classList.add('success');
    setTimeout(function() {
        el.classList.add('hidden');
    }, 5000);
}

function showLoading(msg) {
    console.log('Loading:', msg);
}

function hideLoading() {}

// ============================================
// LOAD EXISTING APPRAISAL
// ============================================
function checkForTracking() {
    var urlParams = new URLSearchParams(window.location.search);
    var trackId = urlParams.get('track');
    if (trackId) {
        loadAppraisalForTracking(trackId);
        return true;
    }
    return false;
}

async function loadAppraisalForTracking(id) {
    initSupabase();
    if (!supabaseClient) return;

    var { data: appraisal, error } = await supabaseClient
        .from('plan_appraisals')
        .select('*')
        .eq('id', id)
        .single();

    if (appraisal) {
        appraisalId = appraisal.id;
        appraisalState.answers = appraisal.answers || {};
        appraisalState.comments = appraisal.comments || {};
        appraisalState.hod_approved = appraisal.hod_approved || false;
        appraisalState.ceo_approved = appraisal.ceo_approved || false;
        appraisalState.status = appraisal.status || 'building_inspector';
        appraisalState.inspector_signed = appraisal.inspector_signed || false;
        appraisalState.tech_signed = appraisal.tech_signed || false;
        appraisalState.planner_signed = appraisal.planner_signed || false;

        document.getElementById('stepDetails').classList.add('hidden');
        document.getElementById('stepAppraisal').classList.remove('hidden');

        document.getElementById('displayOwnerName').textContent = appraisal.owner_name;
        document.getElementById('displayZone').textContent = appraisal.zone || '-';
        document.getElementById('displayLocation').textContent = appraisal.location || '-';
        document.getElementById('displayStandNumber').textContent = appraisal.stand_number || '-';
        document.getElementById('displayContact').textContent = appraisal.contact || '-';
        document.getElementById('displaySex').textContent = appraisal.sex || '-';
        
        document.getElementById('displayPlanFile').textContent = appraisal.plan_file_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayLeaseFile').textContent = appraisal.lease_file_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayArchCertFile').textContent = appraisal.architecture_cert_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayPlanApprovalReceiptFile').textContent = appraisal.plan_approval_receipt_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayHealthFormFile').textContent = appraisal.health_form_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayRatesStatementFile').textContent = appraisal.rates_statement_url ? 'Uploaded' : 'Not uploaded';
        
        document.getElementById('displayAppraisalNumber').textContent = appraisal.appraisal_number;

        renderAppraisalTable();
        initializeCanvases();

        if (appraisalState.status === 'approved') {
            document.getElementById('downloadPdfBtn').style.display = 'inline-block';
        }

        checkAllApproved();
    }
}

// ============================================
// CLIENT VIEW LOGIC (READ-ONLY)
// ============================================
async function loadAppraisalForClient(id) {
    try {
        var { data: appraisal, error } = await supabaseClient
            .from('plan_appraisals')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !appraisal) throw new Error('Appraisal not found');

        appraisalId = appraisal.id;
        appraisalState.answers = appraisal.answers || {};
        appraisalState.comments = appraisal.comments || {};
        appraisalState.status = appraisal.status || 'building_inspector';

        document.getElementById('stepDetails').classList.add('hidden');
        document.getElementById('stepAppraisal').classList.remove('hidden');

        document.getElementById('displayOwnerName').textContent = appraisal.owner_name;
        document.getElementById('displayZone').textContent = appraisal.zone || '-';
        document.getElementById('displayLocation').textContent = appraisal.location || '-';
        document.getElementById('displayStandNumber').textContent = appraisal.stand_number || '-';
        document.getElementById('displayContact').textContent = appraisal.contact || '-';
        document.getElementById('displaySex').textContent = appraisal.sex || '-';
        
        document.getElementById('displayPlanFile').textContent = appraisal.plan_file_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayLeaseFile').textContent = appraisal.lease_file_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayArchCertFile').textContent = appraisal.architecture_cert_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayPlanApprovalReceiptFile').textContent = appraisal.plan_approval_receipt_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayHealthFormFile').textContent = appraisal.health_form_url ? 'Uploaded' : 'Not uploaded';
        document.getElementById('displayRatesStatementFile').textContent = appraisal.rates_statement_url ? 'Uploaded' : 'Not uploaded';
        
        document.getElementById('displayAppraisalNumber').textContent = appraisal.appraisal_number;

        currentStaffRole = 'client'; 
        renderAppraisalTableForClient();

        var statusEl = document.getElementById('appraisalStatusText');
        
        if (appraisal.status === 'approved') {
            statusEl.textContent = 'Status: Approved';
            statusEl.style.background = '#28a745';
            statusEl.style.color = 'white';
        } else {
            statusEl.textContent = 'Status: Failed';
            statusEl.style.background = '#dc3545';
            statusEl.style.color = 'white';
        }

    } catch (error) {
        console.error('Error loading client view:', error);
        document.body.innerHTML = '<div style="text-align:center; padding:50px;"><h2>Error</h2><p>Could not load appraisal details.</p></div>';
    }
}

function renderAppraisalTableForClient() {
    var tbody = document.getElementById('appraisalTableBody');
    tbody.innerHTML = '';

    questions.forEach(function(section) {
        var headerRow = document.createElement('tr');
        headerRow.className = 'section-header';
        headerRow.innerHTML = `<td colspan="5"><strong>${section.section}. ${section.sectionLabel}</strong></td>`;
        tbody.appendChild(headerRow);

        section.items.forEach(function(item) {
            var row = document.createElement('tr');

            var idCell = document.createElement('td');
            idCell.textContent = item.id;
            row.appendChild(idCell);

            var qCell = document.createElement('td');
            qCell.textContent = item.text;
            row.appendChild(qCell);

            ['building_inspector', 'planning_tech', 'district_planner'].forEach(function(role) {
                var cell = document.createElement('td');
                var key = item.id + '_' + role;
                var value = appraisalState.answers[key] || '';
                var comment = appraisalState.comments[key] || '';

                var html = '<div style="display:flex;flex-direction:column;gap:3px;">';
                html += `<div style="display:flex;gap:5px;justify-content:center;">
                            <span style="font-size:11px;padding:3px 12px;border:1px solid #ddd;border-radius:4px;background:${value === 'yes' ? '#28a745' : value === 'no' ? '#dc3545' : '#f8f9fa'};color:${value === 'yes' || value === 'no' ? 'white' : '#666'};">
                                ${value === 'yes' ? 'Yes' : value === 'no' ? 'No' : '---'}
                            </span>
                         </div>`;

                if (comment) {
                    html += `<div style="margin-top:4px;border-top:1px solid #eee;padding-top:4px;">
                                <span style="font-size:8pt;color:#999;">Comment:</span>
                                <div style="font-size:9pt;color:#333;font-weight:bold;">${comment}</div>
                             </div>`;
                }
                html += '</div>';
                cell.innerHTML = html;
                row.appendChild(cell);
            });

            tbody.appendChild(row);
        });
    });
}

// ============================================
// INITIALIZE
// ============================================
(async function init() {
    console.log('Initializing Plan Appraisal Form...');
    initSupabase();
    
    if (isClientView) {
        if (!clientAppraisalId) {
            document.body.innerHTML = '<div style="text-align:center; padding:50px;"><h2>Invalid Link</h2><p>No appraisal ID provided.</p></div>';
            return;
        }

        document.querySelector('.staff-info').style.display = 'none';
        document.querySelector('.approval-actions').style.display = 'none';
        document.querySelector('.signature-section').style.display = 'none';
        document.querySelector('.back-link').style.display = 'none';
        
        // HIDE THE FAILED PLANS BUTTON FOR CLIENT VIEW
        var failedPlansBtn = document.getElementById('viewFailedPlansBtn');
        if (failedPlansBtn) failedPlansBtn.style.display = 'none';
        
        await loadAppraisalForClient(clientAppraisalId);
        return;
    }

    if (!currentStaffUser || !currentStaffName || !currentStaffUserId) {
        console.warn('No user session found. Redirecting to login.');
        var infoSection = document.getElementById('staffInfoSection');
        if (infoSection) {
            infoSection.innerHTML = '<div class="error">Please login first. <a href="index.html">Go to Login</a></div>';
        }
        return;
    }

    var profile = await fetchUserRoleAndName(currentStaffUserId);
    currentStaffRole = profile.role || 'building_inspector';
    if (profile.name) {
        currentStaffName = profile.name;
        sessionStorage.setItem('staffDisplayName', currentStaffName);
    }
    sessionStorage.setItem('staffRole', currentStaffRole);

    var nameEl = document.getElementById('staffName');
    var badge = document.getElementById('staffRoleBadge');
    
    if (nameEl) nameEl.textContent = currentStaffName;
    if (badge) {
        badge.textContent = getStaffRoleDisplay(currentStaffRole);
        badge.className = 'role-badge ' + getRoleBadgeClass(currentStaffRole);
    }

    if (!checkForTracking()) {
        // Normal mode
    }
})();

document.getElementById('emergencyModal').addEventListener('click', function(e) {
    if (e.target === this) {
        closeEmergencyModal();
    }
});
