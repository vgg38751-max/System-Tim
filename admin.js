let adminSecret = '';

// Hàm đăng nhập
async function loginAdmin() {
    adminSecret = document.getElementById('adminSecret').value;
    
    try {
        // Cố tình gọi API lấy dữ liệu test mật khẩu
        const res = await fetch(`/api/admin/capsules?secret=${adminSecret}`);
        if(res.ok) {
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('admin-dashboard').style.display = 'block';
            loadData(); // Tải dữ liệu thật
        } else {
            alert("⚠️ Mật mã lõi bất hợp lệ! Xâm nhập bị từ chối.");
        }
    } catch (e) {
        alert("Lỗi kết nối tới Máy Chủ Trạm Thời Gian.");
    }
}

// Hàm render dữ liệu ra bảng
async function loadData() {
    const res = await fetch(`/api/admin/capsules?secret=${adminSecret}`);
    const data = await res.json();
    
    let total = data.length;
    let pending = data.filter(c => c.status === 'pending').length;
    let sent = total - pending;

    // Cập nhật thẻ thống kê
    document.getElementById('totalCapsules').innerText = total;
    document.getElementById('pendingCapsules').innerText = pending;
    document.getElementById('sentCapsules').innerText = sent;

    let html = '';
    if(data.length === 0) {
        html = `<tr><td colspan="5" style="text-align:center;">Trạm Trống - Chưa có ký ức nào được khởi tạo.</td></tr>`;
    }

    data.forEach(c => {
        const dateStr = new Date(c.targetDate).toLocaleDateString('vi-VN');
        html += `
            <tr>
                <td><strong>${c.senderName}</strong></td>
                <td>${c.senderEmail}</td>
                <td>${dateStr}</td>
                <td><span class="badge ${c.status}">${c.status.toUpperCase()}</span></td>
                <td>
                    ${c.status === 'pending' 
                        ? `<button class="action-btn" onclick="forceSend('${c._id}')">Ép Gửi Ngay (Test)</button>` 
                        : '<span style="color: #666;">Đã Hỏa Tốc</span>'}
                </td>
            </tr>
        `;
    });
    document.getElementById('capsuleList').innerHTML = html;
}

// Chức năng Test - Ép Gửi Sớm
async function forceSend(id) {
    if(!confirm("⚠️ CẢNH BÁO: Hành động này phá vỡ vòng lặp thời gian.\nHệ thống sẽ lập tức gửi Email tới tương lai của người này bằng API thật.\n\nBạn có chắc chắn muốn Tác động Cưỡng chế?")) return;
    
    // Đổi chữ nút (Optional UI boost)
    const res = await fetch(`/api/admin/force-send/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: adminSecret })
    });
    
    if(res.ok) {
        alert("✔️ KHỚP TÍN HIỆU! Mail đã được bắn ra tới mục tiêu.");
        loadData(); // Load lại data cho thẻ nhảy sang ĐÃ GỬI
    } else {
        const err = await res.json();
        alert("❌ Lỗi gửi tín hiệu: " + (err.error || 'Server lỗi'));
    }
}
