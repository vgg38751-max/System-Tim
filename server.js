require('dotenv').config();
const express = require('express');
const cron = require('node-cron');
const nodemailer = require('nodemailer');
const cors = require('cors');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// === 1. CẤU HÌNH SUPABASE (Lõi Lưu Trữ Siêu Máy Tính Mới) ===
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

console.log('⚡ Máy chủ đang kích hoạt giao thức Supabase...');

// === 2. CẤU HÌNH GỬI EMAIL MIỄN PHÍ QUA GMAIL ===
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, // Google Email 
        pass: process.env.EMAIL_PASS  // Mật khẩu ứng dụng 16 ký tự
    }
});

// === 3. XỬ LÝ THEO YÊU CẦU TỪ WEB (API) ===

// A. User gửi một Ký Ức hẹn giờ (Từ trang chủ)
app.post('/api/capsules', async (req, res) => {
    try {
        const { senderName, senderEmail, message, years } = req.body;
        
        // Cài đặt ngày mở khóa dựa vào số năm
        const targetDate = new Date();
        targetDate.setFullYear(targetDate.getFullYear() + parseInt(years));

        // Lưu bản ghi vào hệ thống Supabase PostgreSQL
        const { data, error } = await supabase
            .from('capsules')
            .insert([
                { 
                    sender_name: senderName, 
                    sender_email: senderEmail, 
                    message: message, 
                    target_date: targetDate.toISOString(),
                    status: 'pending' 
                }
            ]);

        if (error) throw error;
        
        // Tổ chức gửi mail xác nhận (tùy chọn)
        const mailOptions = {
            from: `"Trạm Thời Gian" <${process.env.EMAIL_USER}>`,
            to: senderEmail,
            subject: 'TRẠM THỜI GIAN: Xác nhận Khóa Ký Ức',
            text: `Chào ${senderName},\n\nThông điệp của bạn đã được mã hóa vào Lõi Dữ Liệu PostgreSQL.\nNó sẽ tự động được giải phóng và gửi cho bạn vào ngày: ${targetDate.toLocaleDateString()}.\n\nHẹn gặp lại năm ấy!`
        };
        transporter.sendMail(mailOptions).catch(err => console.log('Lỗi gửi mail xác nhận:', err));

        res.status(201).json({ success: true, message: 'Đã lưu trữ an toàn' });
    } catch (error) {
        console.error('Lỗi insert:', error);
        res.status(500).json({ success: false, message: 'Lỗi hệ thống' });
    }
});

// B. Lấy danh sách thống kê cho Màn hình ADMIN
app.get('/api/admin/capsules', async (req, res) => {
    const { secret } = req.query;
    if (secret !== process.env.ADMIN_SECRET) return res.status(401).json({ error: 'Truy cập trái phép' });
    
    // Rút data từ bảng capsules
    const { data: capsules, error } = await supabase
        .from('capsules')
        .select('*')
        .order('created_at', { ascending: false });
        
    if (error) return res.status(500).json({ error: error.message });

    // Map lại format để khớp với giao diện cũ (MongoDB đổi qua Postgres)
    const formattedData = capsules.map(c => ({
        _id: c.id,
        senderName: c.sender_name,
        senderEmail: c.sender_email,
        message: c.message,
        targetDate: c.target_date,
        status: c.status,
        createdAt: c.created_at
    }));

    res.json(formattedData);
});

// C. Admin Click nút ÉP GỬI ĐỂ TEST email
app.post('/api/admin/force-send/:id', async (req, res) => {
    const { secret } = req.body;
    if (secret !== process.env.ADMIN_SECRET) return res.status(401).json({ error: 'Mật mã sai' });

    try {
        const { id } = req.params;
        const { data: capsule, error: getErr } = await supabase
            .from('capsules')
            .select('*')
            .eq('id', id)
            .single();

        if (getErr || !capsule) return res.status(404).json({ error: 'Không tìm thấy' });

        const mailOptions = {
            from: `"Trạm Thời Gian" <${process.env.EMAIL_USER}>`,
            to: capsule.sender_email,
            subject: 'Trạm Thời Gian: Tín hiệu từ Quá Khứ',
            text: `[CHẾ ĐỘ MỞ KHÓA BỞI ADMIN]\n\nChào ${capsule.sender_name},\nĐây là thông điệp bạn đã gửi từ quá khứ:\n\n"${capsule.message}"\n\nTín hiệu kết thúc.`
        };

        transporter.sendMail(mailOptions, async (error, info) => {
            if (error) return res.status(500).json({ error: 'Lỗi cấu hình Tọa độ Email.' });
            
            // Cập nhật lại status trên DB
            await supabase
                .from('capsules')
                .update({ status: 'sent' })
                .eq('id', id);

            res.json({ success: true, message: 'Đã ép gửi thành công' });
        });

    } catch (err) {
        res.status(500).json({ error: 'Lỗi máy chủ' });
    }
});

// === 4. ĐỘNG CƠ CỐT LÕI (Cron Job quét tự động) ===
cron.schedule('0 * * * *', async () => {
    const nowISO = new Date().toISOString();
    console.log(`[CRON] Hệ thống đang xoay Lõi Thời Gian: ${nowISO}`);

    try {
        const { data: pendingCapsules, error } = await supabase
            .from('capsules')
            .select('*')
            .eq('status', 'pending')
            .lte('target_date', nowISO); // Tìm target_date <= hiện tại

        if (error) throw error;

        for (let cap of pendingCapsules) {
            const mailOptions = {
                from: `"Trạm Thời Gian" <${process.env.EMAIL_USER}>`,
                to: cap.sender_email,
                subject: 'Trạm Thời Gian: Giai Điệu Thời Gian Đã Ngân Lên',
                text: `Chào ${cap.sender_name},\n\nSau một khoảng thời gian dài, Hệ thống đã mở khóa. Đây là thông điệp bạn từng gửi:\n\n"${cap.message}"\n\nBạn có tự hào về bản thân lúc này không?`
            };

            await transporter.sendMail(mailOptions);
            
            await supabase
                .from('capsules')
                .update({ status: 'sent' })
                .eq('id', cap.id);
            
            console.log(`[CHUYỂN GIAO THÀNH CÔNG] Ký ức UUID: ${cap.id}`);
        }
    } catch (error) {
        console.error('Lỗi cron job:', error);
    }
});

// Anti-Sleep Endpoint
app.get('/ping', (req, res) => res.send('Pong! Thời gian vẫn đang trôi qua trên Supabase.'));

// Khởi chạy Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 TRẠM THỜI GIAN ĐÃ KÍCH HOẠT (SUPABASE CORE)! CHẠY TẠI CỔNG ${PORT}`);
});
