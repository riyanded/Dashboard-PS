// =========================================================================
// KONFIGURASI API BACKEND (VERCEL TO GOOGLE APPS SCRIPT)
// =========================================================================
// Ganti URL di bawah dengan URL Web App (akhiran /exec) yang baru Anda deploy
const GAS_API_URL =
  "https://script.google.com/macros/s/AKfycbwsXMBLoG1bhT2woBh78k4Rsbvv09hhUtOScPcWJOK30jpteXVsMtF4ycItk336sJMQ/exechttps://script.google.com/macros/s/AKfy...CONTOH_ID.../exec";

function executeBackend(action, data = {}) {
  return new Promise((resolve, reject) => {
    fetch(GAS_API_URL, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: action, data: data }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Respons jaringan bermasalah");
        return res.json();
      })
      .then((res) => resolve(res))
      .catch((err) => {
        console.error("Kesalahan API Backend:", err);
        reject(err);
      });
  });
}

// =========================================================================
// VARIABEL GLOBAL
// =========================================================================
let myChartInstance = null;
let currentUserRole = "";
let userDataList = [];
let autoRefreshTimer = null;
let globalAlertTimer = null;
let distChartInstances = {};

let currentCalDate = new Date();
let allActivities = [];
let filterCat = "All";
let filterStat = "All";

// =========================================================================
// FUNGSI NOTIFIKASI ALERT
// =========================================================================
function fetchGlobalAlerts() {
  executeBackend("getGlobalAlerts")
    .then(function (res) {
      if (res.success) {
        const bellIcon = document.getElementById("bell-icon");
        const bellBadge = document.getElementById("bell-badge");
        const alertList = document.getElementById("alert-list");

        if (res.alerts.length > 0) {
          if (bellIcon) {
            bellIcon.style.color = "#ef4444";
            bellIcon.classList.add("fa-shake");
          }
          if (bellBadge) {
            bellBadge.style.display = "block";
            bellBadge.innerText = res.alerts.length;
          }

          let listHtml = "";
          res.alerts.forEach((msg) => {
            listHtml += `<div style="padding: 8px; border-bottom: 1px solid #f3f4f6; display: flex; gap: 8px; align-items: start;">
                             <i class="fa-solid fa-circle-exclamation" style="color: #f59e0b; margin-top: 2px;"></i>
                             <span>${msg}</span>
                           </div>`;
          });
          if (alertList) alertList.innerHTML = listHtml;
        } else {
          if (bellIcon) {
            bellIcon.style.color = "#4b5563";
            bellIcon.classList.remove("fa-shake");
          }
          if (bellBadge) {
            bellBadge.style.display = "none";
          }
          if (alertList)
            alertList.innerHTML =
              '<div style="padding: 10px; text-align: center;">Semua sistem berjalan normal.</div>';
        }
      }
    })
    .catch((err) => console.error("Gagal mengambil alert:", err));
}

function toggleAlertMenu(event) {
  event.stopPropagation();
  const dropdown = document.getElementById("alert-dropdown");
  if (dropdown)
    dropdown.style.display =
      dropdown.style.display === "none" ? "block" : "none";
  document
    .querySelectorAll(".profile-dropdown")
    .forEach((d) => d.classList.remove("show"));
}

// =========================================================================
// FUNGSI AUTHENTIKASI & MENU
// =========================================================================
function togglePasswordVisibility() {
  const passInput = document.getElementById("password");
  const toggleIcon = document.getElementById("togglePassword");
  if (passInput.type === "password") {
    passInput.type = "text";
    toggleIcon.classList.remove("fa-eye");
    toggleIcon.classList.add("fa-eye-slash");
  } else {
    passInput.type = "password";
    toggleIcon.classList.remove("fa-eye-slash");
    toggleIcon.classList.add("fa-eye");
  }
}

function toggleMenu(event) {
  event.stopPropagation();
  document.getElementById("dropdown-menu").classList.toggle("show");
}

window.onclick = function (event) {
  if (!event.target.closest(".nav-right")) {
    document
      .querySelectorAll(".profile-dropdown")
      .forEach((d) => d.classList.remove("show"));
    const alertDrop = document.getElementById("alert-dropdown");
    if (alertDrop) alertDrop.style.display = "none";
  }
};

function login() {
  const user = document.getElementById("username").value;
  const pass = document.getElementById("password").value;
  const btn = document.getElementById("btn-login");
  const msg = document.getElementById("login-message");

  if (!user || !pass) {
    msg.innerText = "Harap isi semua kolom!";
    return;
  }

  btn.innerText = "Mengecek...";
  btn.disabled = true;
  msg.innerText = "";

  executeBackend("authenticateUser", { user: user, pass: pass })
    .then(function (response) {
      btn.innerText = "Login";
      btn.disabled = false;
      if (response.success) {
        currentUserRole = response.role;
        document.getElementById("login-wrapper").style.display = "none";
        document.getElementById("dashboard-wrapper").style.display = "block";
        document.getElementById("display-username").innerText = response.name;
        document.getElementById("display-role").innerText = response.role;
        document.getElementById("dropdown-name").innerText = response.name;

        const navUserMenu = document.getElementById("nav-user");
        if (navUserMenu) {
          if (response.role === "Admin") {
            navUserMenu.style.display = "block";
          } else {
            navUserMenu.style.display = "none";
          }
        }

        switchPage(
          "page-distribusi",
          document.getElementById("nav-distribusi"),
        );
        fetchGlobalAlerts();
        globalAlertTimer = setInterval(fetchGlobalAlerts, 15000);
      } else {
        msg.innerText = response.message;
      }
    })
    .catch(function (error) {
      btn.innerText = "Login";
      btn.disabled = false;
      msg.innerText = "Terjadi kesalahan jaringan/sistem.";
    });
}

function logout() {
  if (confirm("Apakah Anda yakin ingin logout?")) {
    document.getElementById("login-wrapper").style.display = "flex";
    document.getElementById("dashboard-wrapper").style.display = "none";
    document.getElementById("username").value = "";
    document.getElementById("password").value = "";
    document.getElementById("login-message").innerText = "";
    document.getElementById("dropdown-menu").classList.remove("show");
    currentUserRole = "";

    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }
  }
}

function switchPage(pageId, element) {
  document
    .querySelectorAll(".page-section")
    .forEach((p) => (p.style.display = "none"));
  document.getElementById(pageId).style.display = "block";

  document
    .querySelectorAll(".nav-links li")
    .forEach((i) => i.classList.remove("active"));
  if (element) element.classList.add("active");

  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }

  if (pageId === "page-distribusi") {
    loadDistribusiDashboard();
    autoRefreshTimer = setInterval(function () {
      loadDistribusiDashboard();
    }, 10000);
  } else if (pageId === "page-dashboard") {
    refreshDashboard();
    autoRefreshTimer = setInterval(function () {
      refreshDashboard();
    }, 10000);
  } else if (pageId === "page-inventori") {
    fetchHolding();
    autoRefreshTimer = setInterval(function () {
      fetchHolding();
    }, 10000);
  } else if (pageId === "page-transaksi") {
    loadPlcDashboard();
    autoRefreshTimer = setInterval(function () {
      loadPlcDashboard();
    }, 10000);
  } else if (pageId === "page-user") {
    fetchUsers();
  } else if (pageId === "page-tambah") {
    fetchActivities();
  }
}

// =========================================================================
// FUNGSI MENU PRESSURE
// =========================================================================
function loadChart() {
  executeBackend("getDashboardData")
    .then(function (response) {
      const icon = document.getElementById("refresh-icon");
      if (icon) icon.classList.remove("fa-spin");

      if (!response.success) {
        document.getElementById("status-cards-container").innerHTML =
          `<p style="color:red; padding:20px;">Gagal: ${response.message}</p>`;
        return;
      }

      document.getElementById("display-date").innerHTML =
        `<i class="fa-regular fa-calendar-days"></i> ${response.currentDate}`;

      let cardsHtml = "";
      let hasAlert = false;

      response.conditions.forEach((cond) => {
        let statusUpper = cond.status.toUpperCase();
        let isRunning = statusUpper === "RUNNING";
        let isAlert =
          statusUpper.includes("ALERT") || statusUpper.includes("TRIP");

        if (isAlert) hasAlert = true;

        let statusColor = isRunning
          ? "#10b981"
          : isAlert
            ? "#ef4444"
            : "#f59e0b";
        let statusIcon = isRunning
          ? "fa-circle-check"
          : isAlert
            ? "fa-triangle-exclamation"
            : "fa-clock";

        cardsHtml += `
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); flex: 1 1 0; min-width: 150px;">
              <div style="font-weight: 800; font-size: 16px; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
                <i class="fa-solid ${statusIcon}" style="color: ${isAlert ? "#ef4444" : "#3b82f6"};"></i>
                <span style="color: ${statusColor};">${cond.status}</span>
              </div>
              <div style="color: #6b7280; font-size: 11px; font-weight: 500; margin-bottom: 12px; border-bottom: 1px solid #f3f4f6; padding-bottom: 8px;">
                 <i class="fa-regular fa-clock"></i> ${cond.datetime}
              </div>
              <div style="color: #1e3a8a; font-weight: 900; font-size: 18px; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                <i class="fa-solid fa-gauge-high"></i> ${cond.currentPressure} Bar
              </div>
              <div style="color: #6b7280; font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 8px;">
                <i class="fa-solid fa-location-dot" style="color: #ef4444;"></i> Lokasi: ${cond.location}
              </div>
            </div>
          `;
      });

      document.getElementById("status-cards-container").innerHTML =
        `<div style="display: flex; gap: 15px; width: 100%;">${cardsHtml}</div>`;

      const bellIcon = document.getElementById("bell-icon");
      const bellBadge = document.getElementById("bell-badge");
      if (bellIcon) {
        if (hasAlert) {
          bellIcon.style.color = "#ef4444";
          bellIcon.classList.add("fa-shake");
          if (bellBadge) bellBadge.style.display = "block";
        } else {
          bellIcon.style.color = "#4b5563";
          bellIcon.classList.remove("fa-shake");
          if (bellBadge) bellBadge.style.display = "none";
        }
      }

      const ctx = document.getElementById("myChart").getContext("2d");
      if (myChartInstance) {
        myChartInstance.destroy();
      }
      myChartInstance = new Chart(ctx, {
        type: "line",
        data: {
          labels: response.labels,
          datasets: [
            {
              label: response.datasets[0].label,
              data: response.datasets[0].data,
              borderColor: "#3b82f6",
              tension: 0.4,
            },
            {
              label: response.datasets[1].label,
              data: response.datasets[1].data,
              borderColor: "#10b981",
              tension: 0.4,
            },
            {
              label: response.datasets[2].label,
              data: response.datasets[2].data,
              borderColor: "#f59e0b",
              tension: 0.4,
            },
            {
              label: response.datasets[3].label,
              data: response.datasets[3].data,
              borderColor: "#ef4444",
              tension: 0.4,
            },
            {
              label: response.datasets[4].label,
              data: response.datasets[4].data,
              borderColor: "#8b5cf6",
              tension: 0.4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: "bottom" } },
          scales: {
            y: {
              min: 0.5,
              max: 2.5,
              title: { display: true, text: "Tekanan (Bar)" },
            },
            x: { title: { display: true, text: "Waktu" } },
          },
        },
      });
    })
    .catch((err) => {
      document.getElementById("status-cards-container").innerHTML =
        `<p style="color:red; padding:20px;">Gagal: ${err.message}</p>`;
    });
}

function refreshDashboard() {
  const icon = document.getElementById("refresh-icon");
  if (icon) icon.classList.add("fa-spin");
  document.getElementById("display-date").innerHTML =
    `<i class="fa-solid fa-hourglass-half"></i> Memperbarui...`;
  loadChart();
}

// =========================================================================
// FUNGSI MANAJEMEN USER
// =========================================================================
function fetchUsers() {
  document.getElementById("user-table-body").innerHTML =
    '<tr><td colspan="4" style="text-align:center;">Memuat data...</td></tr>';
  executeBackend("getUsersData")
    .then((data) => {
      userDataList = data;
      renderTable();
    })
    .catch((err) => console.error("Error User Data:", err));
}

function renderTable() {
  const tbody = document.getElementById("user-table-body");
  tbody.innerHTML = "";
  const currentLoggedInUser =
    document.getElementById("display-username").innerText;

  userDataList.forEach((user, index) => {
    const roleBadge =
      user.role === "Admin"
        ? '<span class="badge badge-admin">Admin</span>'
        : '<span class="badge badge-user">User</span>';
    const youBadge =
      user.username === currentLoggedInUser
        ? '<span class="badge badge-anda">Anda</span>'
        : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td><div class="user-info"><div class="avatar-small"><i class="fa-solid fa-user"></i></div> ${user.username} ${youBadge}</div></td>
        <td>${user.password}</td>
        <td>${roleBadge}</td>
        <td>
          <button class="btn-icon icon-edit" onclick="openModal(${index})" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="btn-icon icon-delete" onclick="deleteUser(${user.id})" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </td>
      `;
    tbody.appendChild(tr);
  });
}

function openModal(index = null) {
  document.getElementById("userModal").style.display = "flex";
  if (index !== null) {
    let user = userDataList[index];
    document.getElementById("modalTitle").innerText = "Edit User";
    document.getElementById("form-userId").value = user.id;
    document.getElementById("form-username").value = user.username;
    document.getElementById("form-password").value = "";
    document.getElementById("form-role").value = user.role;
  } else {
    document.getElementById("modalTitle").innerText = "Tambah User Baru";
    document.getElementById("form-userId").value = "";
    document.getElementById("form-username").value = "";
    document.getElementById("form-password").value = "";
    document.getElementById("form-role").value = "User";
  }
}

function closeModal() {
  document.getElementById("userModal").style.display = "none";
}

function saveUser() {
  const id = document.getElementById("form-userId").value;
  const username = document.getElementById("form-username").value;
  const password = document.getElementById("form-password").value;
  const role = document.getElementById("form-role").value;

  if (!username) {
    alert("Username harus diisi!");
    return;
  }
  if (!id && !password) {
    alert("Password harus diisi untuk user baru!");
    return;
  }

  const btnSimpan = document.querySelector(".modal-actions .btn-success");
  btnSimpan.innerText = "Menyimpan...";

  executeBackend("saveUserData", {
    id: id,
    username: username,
    password: password,
    role: role,
  })
    .then(function (response) {
      btnSimpan.innerText = "Simpan";
      closeModal();
      fetchUsers();
      alert(response.message);
    })
    .catch((err) => {
      btnSimpan.innerText = "Simpan";
      alert("Error: " + err.message);
    });
}

function deleteUser(id) {
  if (confirm("Apakah Anda yakin ingin menghapus user ini?")) {
    executeBackend("deleteUserData", { id: id })
      .then(function () {
        fetchUsers();
      })
      .catch((err) => alert("Gagal menghapus: " + err.message));
  }
}

// =========================================================================
// FUNGSI MENU HOLDING
// =========================================================================
function fetchHolding() {
  const container = document.getElementById("holding-cards-container");
  const icon = document.getElementById("holding-refresh-icon");
  if (icon) icon.classList.add("fa-spin");
  if (!container.innerHTML.includes("pump-card")) {
    container.innerHTML =
      '<p style="padding: 20px;"><i class="fa-solid fa-spinner fa-spin"></i> Menarik data...</p>';
  }

  executeBackend("getHoldingData")
    .then(function (response) {
      if (icon) icon.classList.remove("fa-spin");
      if (!response.success) {
        console.error("Gagal memuat data holding: " + response.message);
        return;
      }

      let html = "";
      response.data.forEach((pump) => {
        let badge1 =
          pump.status1.toUpperCase() === "ON"
            ? '<span class="status-badge bg-on">ON</span>'
            : '<span class="status-badge bg-off">OFF</span>';
        let badge2 = pump.status2
          ? pump.status2.toUpperCase() === "ON"
            ? '<span class="status-badge bg-on">ON</span>'
            : '<span class="status-badge bg-off">OFF</span>'
          : "";
        let alertHTML = pump.alert
          ? `<span class="bg-alert"><i class="fa-solid fa-triangle-exclamation"></i> ${pump.alert}</span>`
          : "";

        html += `
            <div class="pump-card">
              <div class="pump-header"><i class="fa-solid fa-water"></i> ${pump.name}</div>
              <div class="pump-stats">
                <div class="stat-item"><span class="stat-label">Status Pompa 1</span><span class="stat-value">${badge1}</span></div>
                ${pump.status2 ? `<div class="stat-item"><span class="stat-label">Status Pompa 2</span><span class="stat-value">${badge2}</span></div>` : ""}
                <div class="stat-item"><span class="stat-label">Level Tangki</span><span class="stat-value"><i class="fa-solid fa-layer-group" style="color:#94a3b8"></i> ${pump.level}</span></div>
                <div class="stat-item"><span class="stat-label">Arus Listrik</span><span class="stat-value"><i class="fa-solid fa-bolt" style="color:#eab308"></i> ${pump.arus} A</span></div>
                <div class="stat-item"><span class="stat-label">Waktu ON</span><span class="stat-value"><i class="fa-regular fa-clock" style="color:#10b981"></i> ${pump.onTime}</span></div>
                <div class="stat-item"><span class="stat-label">Waktu OFF</span><span class="stat-value"><i class="fa-regular fa-clock" style="color:#ef4444"></i> ${pump.offTime}</span></div>
                ${pump.alert ? `<div class="stat-item" style="grid-column: span 2;"><span class="stat-label">Peringatan</span><span class="stat-value">${alertHTML}</span></div>` : ""}
              </div>
            </div>
          `;
      });
      container.innerHTML = html;
    })
    .catch((err) => {
      if (icon) icon.classList.remove("fa-spin");
      console.error("Error Fetch Holding:", err);
    });
}

// =========================================================================
// FUNGSI MENU PLC
// =========================================================================
function loadPlcDashboard() {
  const refreshIcon = document.querySelector(
    "#page-transaksi .fa-rotate-right",
  );
  if (refreshIcon) refreshIcon.classList.add("fa-spin");

  executeBackend("getPlcData")
    .then(function (res) {
      if (refreshIcon) refreshIcon.classList.remove("fa-spin");

      if (res.success) {
        let container = document.getElementById("plc-cards-container");
        let html = "";
        let hasAlert = false;

        res.data.plcCards.forEach(function (plc) {
          html += `
             <div style="background: white; padding: 24px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); width: 100%; max-width: 480px; display: flex; flex-direction: column;">
               <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f3f4f6; padding-bottom: 12px; margin-bottom: 15px;">
                 <div>
                   <h3 style="color: #1e3a8a; font-size: 18px; margin: 0 0 4px 0;"><i class="fa-solid fa-microchip"></i> ${plc.plcName}</h3>
                   <div style="color: #6b7280; font-size: 11px; font-weight: 500;"><i class="fa-regular fa-clock"></i> Update: ${plc.timestamp}</div>
                 </div>
                 <div style="text-align: right; font-size: 12px; display: flex; gap: 8px;">
                   <span style="background: #f3f4f6; color: #374151; padding: 4px 8px; border-radius: 4px; font-weight: bold;"><i class="fa-solid fa-layer-group"></i> ${plc.mode}</span>
                   <span style="background: #fef3c7; color: #d97706; padding: 4px 8px; border-radius: 4px; font-weight: bold;"><i class="fa-solid fa-gauge"></i> ${plc.pressure} Bar</span>
                 </div>
               </div>
             `;

          plc.pumps.forEach(function (pump) {
            let statusUpper = pump.status.toUpperCase();
            let isRunning = statusUpper === "RUNNING";
            let isAlert = statusUpper === "ALERT" || statusUpper === "TRIP";

            if (isAlert) hasAlert = true;
            let badgeColor = isRunning
              ? "#10b981"
              : isAlert
                ? "#f59e0b"
                : "#ef4444";

            let paramHtml = "";
            if (plc.plcName === "PLC WTP BOTANIC") {
              paramHtml = `
                      <p style="margin: 0 0 2px 0; color: #9ca3af; font-size: 10px; font-weight: bold;">PARAMETER</p>
                      <div style="display: flex; justify-content: flex-end; gap: 10px; font-size: 12px; font-weight: bold; color: #1f2937;">
                         <span><i class="fa-solid fa-bolt" style="color: #ef4444;" title="Ampere"></i> ${pump.ampere} A</span>
                         <span><i class="fa-solid fa-weight-hanging" style="color: #f59e0b;" title="Load"></i> ${pump.load}%</span>
                         <span><i class="fa-solid fa-fan" style="color: #3b82f6;" title="RPM"></i> ${pump.rpm}</span>
                      </div>
                   `;
            } else {
              paramHtml = `
                      <p style="margin: 0 0 2px 0; color: #9ca3af; font-size: 10px; font-weight: bold;">TV VALUE</p>
                      <div style="display: flex; justify-content: flex-end; gap: 10px; font-size: 13px; font-weight: bold; color: #1f2937;">
                         <span><i class="fa-solid fa-bolt" style="color: #ef4444;" title="TV Value"></i> ${pump.tv}</span>
                      </div>
                   `;
            }

            html += `
               <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid #f9fafb;">
                 <div style="width: 25%;">
                   <p style="margin: 0 0 5px 0; font-weight: bold; color: #4b5563; font-size: 13px;">${pump.name}</p>
                   <span style="background-color: ${badgeColor}; color: white; padding: 3px 10px; border-radius: 4px; font-weight: bold; font-size: 11px;">${pump.status}</span>
                 </div>
                 <div style="width: 30%; text-align: left;">
                   <p style="margin: 0 0 2px 0; color: #9ca3af; font-size: 10px; font-weight: bold;">RUNNING HOURS</p>
                   <p style="margin: 0; font-weight: bold; color: #1f2937; font-size: 13px;"><i class="fa-solid fa-clock" style="color: #10b981;"></i> ${pump.rh} Jam</p>
                 </div>
                 <div style="width: 45%; text-align: right; display: flex; flex-direction: column; justify-content: center;">
                   ${paramHtml}
                 </div>
               </div>
               `;
          });

          if (plc.elecParams) {
            let el = plc.elecParams;
            html += `
                   <div style="margin-top: 15px; border-top: 2px dashed #e5e7eb; padding-top: 15px;">
                     <p style="margin: 0 0 10px 0; font-size: 13px; font-weight: 800; color: #1f2937;">
                       <i class="fa-solid fa-bolt" style="color: #f59e0b;"></i> Parameter Elektrik Panel
                     </p>
                     <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12px;">
                       <div style="background: #f9fafb; padding: 10px; border-radius: 6px; border: 1px solid #f3f4f6;">
                         <p style="margin: 0 0 6px 0; color: #6b7280; font-weight: bold; font-size: 10px;">VOLTAGE L-N (V)</p>
                         <div style="font-weight: bold; color: #1f2937; display: flex; justify-content: space-between;">
                           <span>R: <span style="color:#ef4444">${el.vR}</span></span><span>S: <span style="color:#f59e0b">${el.vS}</span></span><span>T: <span style="color:#3b82f6">${el.vT}</span></span>
                         </div>
                       </div>
                       <div style="background: #f9fafb; padding: 10px; border-radius: 6px; border: 1px solid #f3f4f6;">
                         <p style="margin: 0 0 6px 0; color: #6b7280; font-weight: bold; font-size: 10px;">CURRENT (A)</p>
                         <div style="font-weight: bold; color: #1f2937; display: flex; justify-content: space-between;">
                           <span>R: <span style="color:#ef4444">${el.iR}</span></span><span>S: <span style="color:#f59e0b">${el.iS}</span></span><span>T: <span style="color:#3b82f6">${el.iT}</span></span>
                         </div>
                       </div>
                       <div style="background: #f9fafb; padding: 10px; border-radius: 6px; border: 1px solid #f3f4f6; grid-column: span 2; display: flex; justify-content: space-between; align-items: center;">
                         <div>
                           <p style="margin: 0 0 2px 0; color: #6b7280; font-weight: bold; font-size: 10px;">COS PHI</p>
                           <span style="font-weight: bold; color: #1f2937;">${el.cosPhi}</span>
                         </div>
                         <div style="text-align: center;">
                           <p style="margin: 0 0 2px 0; color: #6b7280; font-weight: bold; font-size: 10px;">FREQ</p>
                           <span style="font-weight: bold; color: #1f2937;">${el.freq} Hz</span>
                         </div>
                         <div style="text-align: right;">
                           <p style="margin: 0 0 2px 0; color: #6b7280; font-weight: bold; font-size: 10px;">TOTAL ENERGY</p>
                           <span style="font-weight: 900; color: #10b981; font-size: 15px;">${el.energy} kWh</span>
                         </div>
                       </div>
                     </div>
                   </div>
                 `;
          }
          html += `</div>`;
        });

        container.innerHTML = html;

        const bellIcon = document.getElementById("bell-icon");
        const bellBadge = document.getElementById("bell-badge");
        if (bellIcon) {
          if (hasAlert || res.data.totalAlerts > 0) {
            bellIcon.style.color = "#ef4444";
            bellIcon.classList.add("fa-shake");
            if (bellBadge) bellBadge.style.display = "block";
          } else {
            bellIcon.style.color = "#4b5563";
            bellIcon.classList.remove("fa-shake");
            if (bellBadge) bellBadge.style.display = "none";
          }
        }
      } else {
        document.getElementById("plc-cards-container").innerHTML =
          `<p style="color:red;">Gagal memuat: ${res.message}</p>`;
      }
    })
    .catch(function (err) {
      if (refreshIcon) refreshIcon.classList.remove("fa-spin");
      document.getElementById("plc-cards-container").innerHTML =
        `<p style="color:red;">Error sistem: ${err.message}</p>`;
    });
}

// =========================================================================
// FUNGSI MENU ACTIVITY CALENDAR
// =========================================================================
function fetchActivities() {
  const page = document.getElementById("page-tambah");
  if (!page) return;

  page.innerHTML = `
      <div style="padding: 40px; text-align: center; color: #1e3a8a;">
        <i class="fa-solid fa-spinner fa-spin fa-2x"></i>
        <p style="margin-top: 10px; font-weight: bold;">Menarik Data Jadwal dari Spreadsheet...</p>
      </div>
    `;

  executeBackend("getWorkingScheduleData")
    .then(function (res) {
      if (!res.success) {
        page.innerHTML = `<p style="color:red; padding:20px; font-weight:bold;">Gagal memuat jadwal: ${res.message}</p>`;
        return;
      }

      let html = `
           <div class="page-header" style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
             <div>
               <h2 style="color: #1e3a8a; margin-bottom: 5px; font-size: 22px;"><i class="fa-solid fa-calendar-days"></i> Master Working Schedule</h2>
               <p style="color: #6b7280; font-size: 14px;">Jadwal Shift & Aktivitas Teknisi PT. KATU</p>
             </div>
             <button class="btn btn-primary" onclick="fetchActivities()"><i class="fa-solid fa-rotate-right"></i> Refresh</button>
           </div>
           
           <div style="background: white; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow-x: auto; margin-bottom: 20px;">
             <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; white-space: nowrap;">
               <thead>
                 <tr>
                   <th style="padding: 10px; border: 1px solid #d1d5db; background: #e5e7eb; position: sticky; left: 0; z-index: 3; min-width: 120px; color: #1e3a8a; font-weight: bold; text-transform: uppercase;">Bulan</th>
         `;

      res.data.monthBlocks.forEach((b, index) => {
        let thickBorder = index > 0 ? "border-left: 3px solid #1e3a8a;" : "";
        html += `<th colspan="${b.colspan}" style="padding: 10px; border: 1px solid #d1d5db; ${thickBorder} background: #e5e7eb; color: #1e3a8a; font-weight: 900; font-size: 14px; letter-spacing: 0.5px;">${b.title}</th>`;
      });

      html += `</tr><tr><th style="padding: 10px; border: 1px solid #e5e7eb; background: #f3f4f6; position: sticky; left: 0; z-index: 3; color: #1f2937; font-weight: bold;">Hari</th>`;

      res.data.hari.forEach((h, index) => {
        let thickBorder =
          index > 0 && res.data.tanggal[index] == 1
            ? "border-left: 3px solid #1e3a8a;"
            : "";
        html += `<th style="padding: 8px 15px; border: 1px solid #e5e7eb; ${thickBorder} background: #f3f4f6; color: #374151;">${h}</th>`;
      });

      html += `</tr><tr><th style="padding: 10px; border: 1px solid #e5e7eb; background: #f3f4f6; position: sticky; left: 0; z-index: 3; color: #1f2937; font-weight: bold;">Tanggal</th>`;

      res.data.tanggal.forEach((t, index) => {
        let thickBorder =
          index > 0 && t == 1 ? "border-left: 3px solid #1e3a8a;" : "";
        html += `<th style="padding: 8px; border: 1px solid #e5e7eb; ${thickBorder} background: #f3f4f6; font-weight: 800; color: #1e3a8a;">${t}</th>`;
      });

      html += `</tr></thead><tbody>`;

      res.data.schedules.forEach((person) => {
        html += `<tr><td style="padding: 10px; border: 1px solid #e5e7eb; font-weight: 800; position: sticky; left: 0; background: white; z-index: 1; text-align: left; color: #4b5563;">${person.name}</td>`;

        person.shifts.forEach((shift, index) => {
          let thickBorder =
            index > 0 && res.data.tanggal[index] == 1
              ? "border-left: 3px solid #1e3a8a;"
              : "";
          let bgStyle = shift.bg ? `background-color: ${shift.bg};` : "";
          let textCol = shift.color
            ? `color: ${shift.color};`
            : "color: #1f2937;";

          if (shift.text.toString().toUpperCase() === "OFF" && !shift.bg) {
            textCol = "color: #ef4444;";
          }
          html += `<td style="padding: 8px; border: 1px solid #e5e7eb; ${thickBorder} font-weight: bold; ${bgStyle} ${textCol}">${shift.text}</td>`;
        });
        html += `</tr>`;
      });
      html += `</tbody></table></div>`;

      if (res.data.colorLegends.length > 0) {
        html += `
               <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 30px;">
                 <h3 style="font-size: 15px; margin-bottom: 15px; color: #374151; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px;"><i class="fa-solid fa-palette"></i> Keterangan Warna Aktivitas</h3>
                 <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px;">
             `;
        res.data.colorLegends.forEach((legend) => {
          html += `
                   <div style="display: flex; align-items: center; gap: 10px; font-size: 13px; color: #4b5563;">
                      <div style="background-color: ${legend.bg}; width: 24px; height: 24px; border-radius: 4px; border: 1px solid #d1d5db; flex-shrink: 0; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.05);"></div>
                      <span style="font-weight: 600;">${legend.text}</span>
                   </div>
                `;
        });
        html += `</div></div>`;
      }
      page.innerHTML = html;
    })
    .catch((err) => {
      page.innerHTML = `<p style="color:red; padding:20px; font-weight:bold;">Error sistem: ${err.message}</p>`;
    });
}

function changeMonth(step) {
  currentCalDate.setMonth(currentCalDate.getMonth() + step);
  renderCalendar();
}
function goToToday() {
  currentCalDate = new Date();
  renderCalendar();
}
function setFilter(type, value, btnElement) {
  let parent = btnElement.parentElement;
  parent
    .querySelectorAll(".btn-filter")
    .forEach((btn) => btn.classList.remove("active"));
  btnElement.classList.add("active");
  if (type === "cat") filterCat = value;
  if (type === "stat") filterStat = value;
  renderCalendar();
  renderTaskList();
}

// CATATAN: renderCalendar() & renderTaskList() hanya memanipulasi DOM dan state internal,
// sehingga tidak membutuhkan perubahan Vercel-fetch. Fungsi-fungsi ini telah dipertahankan di bawah.

function openTaskModal(taskId = null, selectedDate = null) {
  document.getElementById("taskModal").style.display = "flex";
  if (taskId) {
    document.getElementById("taskModalTitle").innerText = "Edit Task";
    let act = allActivities.find((a) => a.id.toString() === taskId.toString());
    if (act) {
      document.getElementById("form-taskId").value = act.id;
      document.getElementById("form-taskTitle").value = act.title;
      document.getElementById("form-taskCategory").value = act.category;
      document.getElementById("form-taskDate").value = act.date;
      document.getElementById("form-taskStartTime").value = act.startTime || "";
      document.getElementById("form-taskDueDate").value = act.dueDate || "";
      document.getElementById("form-taskDueTime").value = act.dueTime || "";
      document.getElementById("form-taskStatus").value = act.status;
    }
  } else {
    document.getElementById("taskModalTitle").innerText = "Tambah Task Baru";
    document.getElementById("form-taskId").value = "";
    document.getElementById("form-taskTitle").value = "";
    document.getElementById("form-taskCategory").value = "WTP-STP LV";
    document.getElementById("form-taskDate").value = selectedDate || "";
    document.getElementById("form-taskStartTime").value = "";
    document.getElementById("form-taskDueDate").value = selectedDate || "";
    document.getElementById("form-taskDueTime").value = "";
    document.getElementById("form-taskStatus").value = "pending";
  }
}

function closeTaskModal() {
  const modal = document.getElementById("taskModal");
  if (modal) modal.style.display = "none";
}

function saveTask() {
  let taskData = {
    id: document.getElementById("form-taskId").value,
    title: document.getElementById("form-taskTitle").value,
    category: document.getElementById("form-taskCategory").value,
    date: document.getElementById("form-taskDate").value,
    startTime: document.getElementById("form-taskStartTime").value,
    dueDate: document.getElementById("form-taskDueDate").value,
    dueTime: document.getElementById("form-taskDueTime").value,
    status: document.getElementById("form-taskStatus").value,
  };

  if (!taskData.title || !taskData.date) {
    alert("Nama Task dan Tanggal Mulai wajib diisi!");
    return;
  }

  const btn = document.getElementById("btnSaveTask");
  btn.innerText = "Menyimpan...";
  btn.disabled = true;

  executeBackend("saveActivityData", taskData)
    .then(function (response) {
      btn.innerText = "Simpan";
      btn.disabled = false;
      if (response.success) {
        closeTaskModal();
        fetchActivities();
      } else {
        alert("Gagal menyimpan: " + response.message);
      }
    })
    .catch(function (err) {
      btn.innerText = "Simpan";
      btn.disabled = false;
      alert("Error jaringan: " + err.message);
    });
}

// =========================================================================
// FUNGSI RENDER TABEL & GRAFIK DISTRIBUSI
// =========================================================================
function loadDistribusiDashboard() {
  const container = document.getElementById("distribusi-container");
  const icon = document.getElementById("distribusi-refresh-icon");
  if (icon) icon.classList.add("fa-spin");
  container.style.display = "block";

  executeBackend("getDistribusiData")
    .then(function (res) {
      if (icon) icon.classList.remove("fa-spin");
      if (!res.success) {
        container.innerHTML = `<p style="color:red; font-weight:bold; padding:20px;">Gagal menarik data: ${res.message}</p>`;
        return;
      }

      try {
        let html = "";
        let ps = res.data.ps;
        let bot = res.data.botanic;

        // ==================== WTP PS ====================
        html += `
          <div style="margin-bottom: 50px;">
            <h2 style="color: #1e3a8a; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 20px;">
              <i class="fa-solid fa-water"></i> Monitoring WTP Temporary PS
            </h2>
            
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 20px;">
               <h3 style="color: #1e3a8a; font-size:16px; margin-bottom: 15px;"><i class="fa-solid fa-chart-area" style="color:#3b82f6;"></i> Grafik Gabungan Level & Debit (WTP PS)</h3>
               <div style="height: 320px;"><canvas id="chartPSCombined"></canvas></div>
            </div>

            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow-x: auto; max-height: 400px; overflow-y: auto; margin-bottom: 40px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; white-space: nowrap;">
                <thead style="position: sticky; top: 0; background-color: #f3f4f6; z-index: 10;">
                  <tr>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Tanggal</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Jam</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color: #3b82f6;">Level RWT</th><th style="padding: 10px; border: 1px solid #e5e7eb; color: #10b981;">Level CWT</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color: #f59e0b;">Debit Dist</th><th style="padding: 10px; border: 1px solid #e5e7eb; color: #ef4444;">Debit In</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Air Baku</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Tanki TMD</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Tanki Eks</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Propose Eks</th>
                  </tr>
                </thead>
                <tbody>
          `;

        for (let i = ps.table.length - 1; i >= 0; i--) {
          let r = ps.table[i];
          html += `<tr>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.tanggal}</td><td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold;">${r.jam}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; color:#3b82f6; font-weight:bold;">${r.rwt}</td><td style="padding:8px; border:1px solid #e5e7eb; color:#10b981; font-weight:bold;">${r.cwt}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; color:#f59e0b; font-weight:bold;">${r.dist}</td><td style="padding:8px; border:1px solid #e5e7eb; color:#ef4444; font-weight:bold;">${r.in}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.baku}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.tmd}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.eks}</td><td style="padding:8px; border:1px solid #e5e7eb; background:#fef08a; font-weight:bold;">${r.propose}</td>
              </tr>`;
        }
        html += `</tbody></table></div>`;

        html += `
            <h3 style="color: #1e3a8a; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 20px;">
              <i class="fa-solid fa-chart-pie"></i> Analisa Peak & Low Factor (WTP PS)
            </h3>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 20px;">
               <div style="height: 280px;"><canvas id="chartPSFactor"></canvas></div>
            </div>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow-x: auto; margin-bottom: 60px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; white-space: nowrap;">
                <thead style="background-color: #f3f4f6; color: #374151;">
                  <tr>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Tanggal</th><th style="padding: 10px; border: 1px solid #e5e7eb; color:#8b5cf6;">Distribusi (m3/hari)</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Avg m3/jam</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Min</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Max</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">RWT Max</th><th style="padding: 10px; border: 1px solid #e5e7eb; color:#ef4444;">Peak Faktor</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color:#3b82f6;">Low Faktor</th><th style="padding: 10px; border: 1px solid #e5e7eb;">CWT Min</th><th style="padding: 10px; border: 1px solid #e5e7eb;">CWT Max</th>
                  </tr>
                </thead>
                <tbody>
          `;
        ps.factor.table.forEach((r) => {
          let cwtColor =
            parseFloat(r.cwtMax) >= 90
              ? "background:#86efac; color:#166534;"
              : "background:#fca5a5; color:#991b1b;";
          html += `<tr>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold;">${r.tgl}</td><td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; background:#f5f3ff;">${r.dist}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.avg}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.min}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.max}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; color:#1e3a8a;">${r.rwtMax}</td><td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; color:#ef4444;">${r.peak}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; color:#3b82f6;">${r.low}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.cwtMin}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; ${cwtColor}">${r.cwtMax}</td>
              </tr>`;
        });
        html += `</tbody></table></div></div>`;

        // ==================== WTP BOTANIC ====================
        html += `
          <div>
            <h2 style="color: #1e3a8a; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 20px;">
              <i class="fa-solid fa-leaf"></i> Monitoring WTP Botanic
            </h2>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 20px;">
               <h3 style="color: #1e3a8a; font-size:16px; margin-bottom: 15px;"><i class="fa-solid fa-chart-area" style="color:#3b82f6;"></i> Grafik Gabungan Level & Debit (BOTANIC)</h3>
               <div style="height: 320px;"><canvas id="chartBotCombined"></canvas></div>
            </div>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow-x: auto; max-height: 400px; overflow-y: auto;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; white-space: nowrap;">
                <thead style="position: sticky; top: 0; background-color: #f3f4f6; z-index: 10;">
                  <tr>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Tanggal</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Jam</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color: #3b82f6;">Level RWT</th><th style="padding: 10px; border: 1px solid #e5e7eb; color: #10b981;">Level CWT</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color: #f59e0b;">Debit Dist</th><th style="padding: 10px; border: 1px solid #e5e7eb; color: #ef4444;">Debit In</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Air Baku</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Tanki TMD</th><th style="padding: 10px; border: 1px solid #e5e7eb;">Tanki Eks</th>
                  </tr>
                </thead>
                <tbody>
          `;
        for (let i = bot.table.length - 1; i >= 0; i--) {
          let r = bot.table[i];
          html += `<tr>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.tanggal}</td><td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold;">${r.jam}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; color:#3b82f6; font-weight:bold;">${r.rwt}</td><td style="padding:8px; border:1px solid #e5e7eb; color:#10b981; font-weight:bold;">${r.cwt}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; color:#f59e0b; font-weight:bold;">${r.dist}</td><td style="padding:8px; border:1px solid #e5e7eb; color:#ef4444; font-weight:bold;">${r.in}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.baku}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.tmd}</td><td style="padding:8px; border:1px solid #e5e7eb;">${r.eks}</td>
              </tr>`;
        }
        html += `</tbody></table></div>`;

        html += `
            <h3 style="color: #1e3a8a; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-top: 40px; margin-bottom: 20px;">
              <i class="fa-solid fa-chart-pie"></i> Analisa Peak & Low Factor (BOTANIC)
            </h3>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 20px;">
               <div style="height: 280px;"><canvas id="chartBotFactor"></canvas></div>
            </div>
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow-x: auto; margin-bottom: 60px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: center; white-space: nowrap;">
                <thead style="background-color: #f3f4f6; color: #374151;">
                  <tr>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Tanggal</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color:#8b5cf6;">Distribusi (m3/hari)</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Avg m3/jam</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Min</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb;">Max</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color:#ef4444;">Peak Faktor</th>
                    <th style="padding: 10px; border: 1px solid #e5e7eb; color:#3b82f6;">Low Faktor</th>
                  </tr>
                </thead>
                <tbody>
          `;
        bot.factor.table.forEach((r) => {
          html += `<tr>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold;">${r.tgl}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; background:#f5f3ff;">${r.dist}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.avg}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.min}</td>
                <td style="padding:8px; border:1px solid #e5e7eb;">${r.max}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; color:#ef4444;">${r.peak}</td>
                <td style="padding:8px; border:1px solid #e5e7eb; font-weight:bold; color:#3b82f6;">${r.low}</td>
              </tr>`;
        });
        html += `</tbody></table></div></div>`;

        container.innerHTML = html;

        const drawCombinedChart = (id, labels, rwt, cwt, dist, din) => {
          const ctx = document.getElementById(id).getContext("2d");
          if (distChartInstances[id]) distChartInstances[id].destroy();
          distChartInstances[id] = new Chart(ctx, {
            type: "line",
            data: {
              labels: labels,
              datasets: [
                {
                  label: "RWT (m3)",
                  data: rwt,
                  borderColor: "#3b82f6",
                  backgroundColor: "#3b82f622",
                  fill: true,
                  tension: 0.4,
                  yAxisID: "y",
                },
                {
                  label: "CWT (m3)",
                  data: cwt,
                  borderColor: "#10b981",
                  backgroundColor: "#10b98122",
                  fill: true,
                  tension: 0.4,
                  yAxisID: "y",
                },
                {
                  label: "Debit Dist (m3/Jam)",
                  data: dist,
                  borderColor: "#f59e0b",
                  backgroundColor: "#f59e0b22",
                  fill: true,
                  tension: 0.4,
                  yAxisID: "y1",
                },
                {
                  label: "Debit In (m3/Jam)",
                  data: din,
                  borderColor: "#ef4444",
                  backgroundColor: "#ef444422",
                  fill: true,
                  tension: 0.4,
                  yAxisID: "y1",
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: "bottom" } },
              scales: {
                y: {
                  type: "linear",
                  display: true,
                  position: "left",
                  title: { display: true, text: "Level Tangki (m3)" },
                },
                y1: {
                  type: "linear",
                  display: true,
                  position: "right",
                  title: { display: true, text: "Debit Air (m3/Jam)" },
                  grid: { drawOnChartArea: false },
                },
                x: { ticks: { maxRotation: 45, minRotation: 0 } },
              },
            },
          });
        };

        drawCombinedChart(
          "chartPSCombined",
          ps.labels,
          ps.rwt,
          ps.cwt,
          ps.dist,
          ps.in,
        );
        drawCombinedChart(
          "chartBotCombined",
          bot.labels,
          bot.rwt,
          bot.cwt,
          bot.dist,
          bot.in,
        );

        const drawFactorChart = (id, factorData) => {
          const ctxFactor = document.getElementById(id).getContext("2d");
          if (distChartInstances[id]) distChartInstances[id].destroy();
          distChartInstances[id] = new Chart(ctxFactor, {
            type: "line",
            data: {
              labels: factorData.labels,
              datasets: [
                {
                  type: "bar",
                  label: "Total Distribusi (m3/hari)",
                  data: factorData.distTotal,
                  backgroundColor: "#c4b5fd",
                  yAxisID: "y1",
                },
                {
                  type: "line",
                  label: "Peak Faktor",
                  data: factorData.peak,
                  borderColor: "#ef4444",
                  backgroundColor: "#ef4444",
                  tension: 0.3,
                  yAxisID: "y",
                },
                {
                  type: "line",
                  label: "Low Faktor",
                  data: factorData.low,
                  borderColor: "#3b82f6",
                  backgroundColor: "#3b82f6",
                  tension: 0.3,
                  yAxisID: "y",
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: "bottom" } },
              scales: {
                y: {
                  type: "linear",
                  display: true,
                  position: "left",
                  title: { display: true, text: "Skala Faktor" },
                  min: 0,
                  max: 2.5,
                },
                y1: {
                  type: "linear",
                  display: true,
                  position: "right",
                  title: { display: true, text: "Distribusi (m3/hari)" },
                  grid: { drawOnChartArea: false },
                },
              },
            },
          });
        };

        drawFactorChart("chartPSFactor", ps.factor);
        drawFactorChart("chartBotFactor", bot.factor);
      } catch (err) {
        container.innerHTML = `<p style="color:red; font-weight:bold; padding:20px;">Error Render Tampilan: ${err.message}</p>`;
      }
    })
    .catch(function (err) {
      if (icon) icon.classList.remove("fa-spin");
      container.innerHTML = `<p style="color:red; font-weight:bold; padding:20px;">Error Sistem/Server: ${err.message}</p>`;
    });
}

document.addEventListener("DOMContentLoaded", function () {
  // Kosong
});
