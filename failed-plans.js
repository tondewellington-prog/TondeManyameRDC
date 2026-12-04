var SUPABASE_URL = 'https://ocojsigqagaehlebubdw.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_njwmRaZK-bnzut7bZPDpNQ_0VolCv-C';
var supabaseClient = null;

var currentStaffName = sessionStorage.getItem('staffDisplayName');
var currentStaffUserId = sessionStorage.getItem('staffUserId');

function initSupabase() {
    if (!supabaseClient) {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return supabaseClient;
}

async function loadFailedPlans() {
    // Check if user is logged in
    if (!currentStaffUserId || !currentStaffName) {
        document.getElementById('staffInfo').innerHTML = '<span style="color:red;font-weight:bold;">Please login first. <a href="index.html">Go to Login</a></span>';
        return;
    }

    document.getElementById('staffName').textContent = currentStaffName;
    initSupabase();

    try {
        // Fetch appraisals where status is 'failed'
        var { data: failedPlans, error } = await supabaseClient
            .from('plan_appraisals')
            .select('id, appraisal_number, owner_name, stand_number, updated_at, status')
            .eq('status', 'failed')
            .order('updated_at', { ascending: false });

        if (error) throw error;

        var tbody = document.getElementById('failedTableBody');
        tbody.innerHTML = '';

        if (failedPlans.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="no-data">No failed plans found.</td></tr>';
            return;
        }

        failedPlans.forEach(function(plan) {
            var row = document.createElement('tr');
            
            // Format the date
            var dateFailed = plan.updated_at ? new Date(plan.updated_at).toLocaleDateString() : 'N/A';

            row.innerHTML = `
                <td><strong>${plan.appraisal_number}</strong></td>
                <td>${plan.owner_name}</td>
                <td>${plan.stand_number}</td>
                <td>${dateFailed}</td>
                <td><span class="status-badge">${plan.status.toUpperCase()}</span></td>
            `;

            // Add click event to open the read-only view
            row.onclick = function() {
                window.location.href = 'plan-appraisal-form.html?client_view=true&id=' + plan.id;
            };

            tbody.appendChild(row);
        });

    } catch (error) {
        console.error('Error loading failed plans:', error);
        document.getElementById('failedTableBody').innerHTML = '<tr><td colspan="5" class="no-data" style="color:red;">Error loading data. Please check console.</td></tr>';
    }
}

document.addEventListener('DOMContentLoaded', loadFailedPlans);
