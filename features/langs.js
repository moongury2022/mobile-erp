// {"name":"쉬운 한국어와 외국어","description":"화면 언어를 고릅니다. 입력한 내용과 ERP 파일은 그대로 둡니다.","roles":["물류","생산","관리자"],"needs":[]}
const languages=[['ko','쉬운 한국어'],['en','English'],['vi','Tiếng Việt'],['zh-Hans','简体中文'],['ne','नेपाली'],['th','ไทย'],['id','Bahasa Indonesia']];
// 원문 | 쉬운 한국어 | 영어 | 베트남어 | 중국어 간체 | 네팔어 | 태국어 | 인도네시아어
const words=new Map(`
화면 언어|화면 언어|Language|Ngôn ngữ|显示语言|भाषा|ภาษา|Bahasa
저장 실패|저장하지 못했습니다|Could not save|Không lưu được|保存失败|सुरक्षित भएन|บันทึกไม่สำเร็จ|Gagal menyimpan
홈|홈|Home|Trang chủ|首页|गृह|หน้าหลัก|Beranda
설정|설정|Settings|Cài đặt|设置|सेटिङ|ตั้งค่า|Setelan
모은 자료|모은 자료|Records|Dữ liệu|记录|रेकर्ड|รายการ|Catatan
ERP 보내기|ERP 보내기|Send to ERP|Gửi ERP|发送至ERP|ERP मा पठाउने|ส่ง ERP|Kirim ERP
품목|품목|Items|Mặt hàng|物料|वस्तु|สินค้า|Barang
ERP 현장입력|현장 입력|Field entry|Nhập tại chỗ|现场录入|स्थलमा दर्ता|บันทึกหน้างาน|Input lapangan
찍기 시작|찍기 시작|Start scan|Bắt đầu quét|开始扫码|स्क्यान थाल्नुहोस्|เริ่มสแกน|Mulai pindai
생산실적|만든 수량|Production|Sản xuất|生产实绩|उत्पादन|ผลผลิต|Produksi
자재입고|자재 받기|Receive materials|Nhận vật tư|材料入库|सामग्री प्राप्ति|รับวัสดุเข้า|Terima bahan
자재투입|자재 쓰기|Use materials|Dùng vật tư|生产投料|सामग्री प्रयोग|เบิกใช้วัสดุ|Pakai bahan
제품출고|제품 내보내기|Ship products|Xuất thành phẩm|成品出库|उत्पादन पठाउने|จ่ายสินค้าออก|Kirim produk
창고이동|창고 옮기기|Transfer stock|Chuyển kho|仓库调拨|मौज्दात सार्ने|ย้ายคลัง|Pindah stok
재고실사|재고 세기|Count stock|Kiểm kê|库存盘点|मौज्दात गन्ने|ตรวจนับสต็อก|Hitung stok
물류|물류|Logistics|Kho vận|物流|ढुवानी|โลจิสติกส์|Logistik
생산|생산|Production|Sản xuất|生产|उत्पादन|การผลิต|Produksi
오늘 입고|오늘 받은 수|Received today|Nhận hôm nay|今日入库|आज प्राप्त|รับเข้าวันนี้|Masuk hari ini
오늘 출고|오늘 내보낸 수|Shipped today|Xuất hôm nay|今日出库|आज पठाएको|จ่ายออกวันนี้|Keluar hari ini
오늘 생산|오늘 만든 수|Made today|Sản xuất hôm nay|今日生产|आजको उत्पादन|ผลิตวันนี้|Produksi hari ini
오늘 투입|오늘 쓴 수|Used today|Dùng hôm nay|今日投料|आज प्रयोग|ใช้วันนี้|Dipakai hari ini
오늘 모은 자료|오늘 모은 자료|Today|Hôm nay|今日记录|आज|วันนี้|Hari ini
보내기 대기|보낼 자료|To send|Chờ gửi|待发送|पठाउन बाँकी|รอส่ง|Akan dikirim
품목 미확인|품목 확인 필요|Check item|Kiểm tra hàng|待确认物料|वस्तु जाँच|ตรวจสอบสินค้า|Periksa barang
저장 공간 참|저장 공간이 거의 찼습니다. 관리자에게 알려 주세요|Storage is almost full. Tell your manager|Bộ nhớ gần đầy. Hãy báo quản lý|存储空间快满了，请告诉管理员|भण्डारण लगभग भरियो। व्यवस्थापकलाई भन्नुहोस्|พื้นที่เก็บข้อมูลใกล้เต็ม กรุณาแจ้งผู้จัดการ|Penyimpanan hampir penuh. Beri tahu pengelola
건|건|entries|mục|条|वटा|รายการ|entri
무엇을 입력할까요?|할 일을 고르세요|Choose a task|Chọn công việc|选择业务|काम छान्नुहोस्|เลือกงาน|Pilih tugas
방금 모은 자료|방금 저장한 자료|Recent records|Mục vừa lưu|最近记录|भर्खरका रेकर्ड|รายการล่าสุด|Catatan terbaru
주로 어떤 일을 하시나요?|주로 하는 일|Your main job|Công việc chính|主要工作|मुख्य काम|งานหลัก|Pekerjaan utama
기능 고르기|기능 고르기|Choose features|Chọn tính năng|选择功能|सुविधा छान्नुहोस्|เลือกฟังก์ชัน|Pilih fitur
이 기기|이 기기|This device|Thiết bị này|本机|यो उपकरण|อุปกรณ์นี้|Perangkat ini
보안|보안|Security|Bảo mật|安全|सुरक्षा|ความปลอดภัย|Keamanan
자료 관리|자료 관리|Data|Dữ liệu|数据管理|डाटा|จัดการข้อมูล|Data
기준 자료|기본 목록|Master data|Dữ liệu gốc|基础资料|मूल सूची|ข้อมูลหลัก|Data induk
인식 기능|인식 기능|Recognition|Nhận dạng|识别功能|पहिचान|การรู้จำ|Pengenalan
닫기|닫기|Close|Đóng|关闭|बन्द|ปิด|Tutup
저장|저장|Save|Lưu|保存|सुरक्षित गर्नुहोस्|บันทึก|Simpan
확인|확인|OK|Xác nhận|确认|ठीक छ|ตกลง|OK
작업 조건|작업 정보|Task details|Thông tin công việc|作业条件|कामको विवरण|ข้อมูลงาน|Rincian tugas
날짜와 작업 조건을 확인하세요.|날짜와 작업 정보를 확인하세요.|Check the date and task details.|Kiểm tra ngày và thông tin công việc.|请核对日期和作业条件。|मिति र कामको विवरण जाँच्नुहोस्।|ตรวจวันที่และข้อมูลงาน|Periksa tanggal dan rincian tugas.
일자|날짜|Date|Ngày|日期|मिति|วันที่|Tanggal
작업지시번호|작업 번호|Work order|Mã lệnh sản xuất|工单号|कार्यादेश नम्बर|เลขที่ใบสั่งงาน|No. perintah kerja
워크센터|작업장|Work center|Trung tâm làm việc|工作中心|कार्य केन्द्र|ศูนย์งาน|Pusat kerja
공정|작업 단계|Operation|Công đoạn|工序|प्रक्रिया|ขั้นตอน|Proses
작업자|일한 사람|Operator|Người thao tác|操作员|कामदार|ผู้ปฏิบัติงาน|Operator
거래처|거래처|Business partner|Đối tác|往来单位|व्यापार साझेदार|คู่ค้า|Mitra usaha
창고|창고|Warehouse|Kho|仓库|गोदाम|คลัง|Gudang
위치|자리|Location|Vị trí|库位|स्थान|ตำแหน่ง|Lokasi
도착 창고|받는 창고|Destination warehouse|Kho nhận|目标仓库|पुग्ने गोदाम|คลังปลายทาง|Gudang tujuan
도착 위치|받는 자리|Destination location|Vị trí nhận|目标库位|पुग्ने स्थान|ตำแหน่งปลายทาง|Lokasi tujuan
참조번호 (수주·P/O 등)|주문 번호 등|Reference (PO, order)|Số tham chiếu (đơn hàng)|参考号（订单等）|सन्दर्भ नं. (अर्डर)|เลขอ้างอิง (ใบสั่งซื้อ)|No. referensi (pesanan)
저장하고 찍기|저장하고 찍기|Save and scan|Lưu và quét|保存并扫码|सुरक्षित गरी स्क्यान|บันทึกและสแกน|Simpan dan pindai
바코드|바코드|Barcode|Mã vạch|条码|बारकोड|บาร์โค้ด|Kode batang
사진 인식|사진 찾기|Photo match|Tìm qua ảnh|拍照识别|फोटोबाट खोज|ค้นหาจากภาพ|Cari lewat foto
🔎 품목 검색|🔎 품목 찾기|🔎 Find item|🔎 Tìm hàng|🔎 查找物料|🔎 वस्तु खोज|🔎 ค้นสินค้า|🔎 Cari barang
🖼 사진 파일|🖼 사진 고르기|🖼 Photo file|🖼 Chọn ảnh|🖼 选择照片|🖼 फोटो छान्नुहोस्|🖼 เลือกภาพ|🖼 Pilih foto
⚡ 1개씩|⚡ 1개씩|⚡ Add one|⚡ Thêm 1|⚡ 每次1件|⚡ एक पटकमा १|⚡ ทีละ 1|⚡ Satu per satu
⚡ 1개씩 켜짐|⚡ 1개씩 켬|⚡ Add one on|⚡ Đang thêm 1|⚡ 已启用单件模式|⚡ एकल मोड चालू|⚡ เปิดโหมดทีละ 1|⚡ Mode satu aktif
코드 직접 입력 / 스캐너|코드 입력|Enter or scan code|Nhập hoặc quét mã|输入或扫描条码|कोड लेख्नुहोस् वा स्क्यान गर्नुहोस्|ใส่หรือสแกนรหัส|Ketik atau pindai kode
카메라를 쓸 수 없습니다. 카메라를 허용하거나 아래에서 코드 입력 또는 사진 파일을 고르세요.|카메라를 쓸 수 없어요. 권한을 주거나 코드나 사진을 넣으세요.|Camera unavailable. Allow access, enter a code or choose a photo.|Không dùng được máy ảnh. Hãy cấp quyền, nhập mã hoặc chọn ảnh.|无法使用相机。请授权、输入条码或选择照片。|क्यामेरा चलेन। अनुमति दिनुहोस् वा कोड वा फोटो दिनुहोस्।|ใช้กล้องไม่ได้ โปรดให้สิทธิ์ ใส่รหัส หรือเลือกภาพ|Kamera tidak tersedia. Izinkan akses, ketik kode atau pilih foto.
카메라를 켜는 중…|카메라 여는 중…|Starting camera…|Đang mở máy ảnh…|正在打开相机…|क्यामेरा खुल्दैछ…|กำลังเปิดกล้อง…|Membuka kamera…
바코드를 네모 안에 맞춰 주세요|네모 안에 바코드를 맞추세요|Fit barcode inside the frame|Đặt mã vạch trong khung|将条码对准方框|बारकोड फ्रेमभित्र राख्नुहोस्|วางบาร์โค้ดในกรอบ|Posisikan kode di dalam bingkai
찍기|찍기|Scan|Quét|扫码|स्क्यान|สแกน|Pindai
촬영|사진 찍기|Take photo|Chụp ảnh|拍照|फोटो खिच्नुहोस्|ถ่ายภาพ|Ambil foto
손전등|불 켜기|Flashlight|Đèn pin|手电筒|बत्ती|ไฟฉาย|Senter
확대|크게 보기|Zoom|Phóng to|放大|ठूलो बनाउनुहोस्|ขยาย|Perbesar
LOT 찍기|LOT 찍기|Scan LOT|Quét lô|扫描批号|लट स्क्यान|สแกนล็อต|Pindai LOT
입고 수량|받은 수량|Received quantity|Số lượng nhận|入库数量|प्राप्त परिमाण|จำนวนที่รับ|Jumlah diterima
투입 수량|쓴 수량|Quantity used|Số lượng dùng|投料数量|प्रयोग भएको मात्रा|จำนวนที่ใช้|Jumlah dipakai
양품 수량|잘 만든 수량|Good units|Số lượng đạt|合格数量|राम्रो उत्पादन|จำนวนงานดี|Jumlah baik
불량 수량|불량 수량|Defective units|Số lượng lỗi|不良数量|दोषयुक्त संख्या|จำนวนงานเสีย|Jumlah cacat
출고 수량|내보낸 수량|Shipped quantity|Số lượng xuất|出库数量|पठाएको परिमाण|จำนวนที่จ่ายออก|Jumlah dikirim
이동 수량|옮긴 수량|Transfer quantity|Số lượng chuyển|调拨数量|सारेको परिमाण|จำนวนที่ย้าย|Jumlah dipindah
실제 수량|직접 센 수량|Counted quantity|Số lượng kiểm đếm|实盘数量|गनेको परिमाण|จำนวนที่นับได้|Jumlah terhitung
지우기|지우기|Clear|Xóa|清空|मेट्नुहोस्|ล้าง|Kosongkan
LOT 번호|LOT 번호|Lot number|Số lô|批号|लट नम्बर|เลขล็อต|Nomor lot
(LOT 관리 품목)|(LOT 필요)|(LOT required)|(Cần số lô)|（需要批号）|(लट चाहिन्छ)|(ต้องมีเลขล็อต)|(LOT wajib)
메모|메모|Note|Ghi chú|备注|टिप्पणी|หมายเหตุ|Catatan
📷 사진 첨부|📷 사진 넣기|📷 Add photo|📷 Thêm ảnh|📷 添加照片|📷 फोटो थप्नुहोस्|📷 แนบภาพ|📷 Tambah foto
📷 사진 바꾸기|📷 사진 바꾸기|📷 Change photo|📷 Đổi ảnh|📷 更换照片|📷 फोटो बदल्नुहोस्|📷 เปลี่ยนภาพ|📷 Ganti foto
저장하고 더 찍기|저장하고 더 찍기|Save and keep scanning|Lưu và quét tiếp|保存并继续扫码|सुरक्षित गरी फेरि स्क्यान|บันทึกและสแกนต่อ|Simpan dan pindai lagi
삭제|삭제|Delete|Xóa|删除|हटाउनुहोस्|ลบ|Hapus
저장 중…|저장 중…|Saving…|Đang lưu…|保存中…|सुरक्षित हुँदैछ…|กำลังบันทึก…|Menyimpan…
수량을 입력하세요|수량을 넣으세요|Enter a quantity|Nhập số lượng|请输入数量|परिमाण लेख्नुहोस्|ใส่จำนวน|Masukkan jumlah
수량이 음수여서 저장하지 않았습니다. 0 이상으로 고치세요|수량은 0 이상이어야 해요|Quantity cannot be negative|Số lượng không được âm|数量不能为负数|परिमाण ऋणात्मक हुन सक्दैन|จำนวนต้องไม่ติดลบ|Jumlah tidak boleh negatif
0으로 바뀌는 수량입니다. 소수 넷째 자리까지만 입력하세요|0이 됩니다. 소수점 아래 네 자리까지만 넣으세요.|This rounds to 0. Use up to 4 decimal places.|Số này sẽ thành 0. Nhập tối đa 4 chữ số thập phân.|将舍入为0。请最多输入4位小数。|यो ० हुन्छ। दशमलवपछि बढीमा ४ अङ्क लेख्नुहोस्।|จะปัดเป็น 0 ใช้ทศนิยมไม่เกิน 4 ตำแหน่ง|Dibulatkan ke 0. Maksimal 4 angka desimal.
이 자료와 첨부 사진을 지울까요?|이 자료와 붙인 사진을 지울까요?|Delete this record and its attached photo?|Xóa bản ghi và ảnh đính kèm này?|删除这条记录及所附照片吗？|यो रेकर्ड र जोडिएको फोटो हटाउने हो?|ลบรายการนี้และรูปที่แนบมาหรือไม่|Hapus catatan ini dan foto terlampir?
삭제했습니다|지웠습니다|Deleted|Đã xóa|已删除|हटाइयो|ลบแล้ว|Dihapus
수정했습니다|고쳤습니다|Updated|Đã sửa|已修改|सच्याइयो|แก้ไขแล้ว|Diperbarui
저장 공간이 부족해 저장하지 못했습니다. ERP 저장을 확인한 자료만 정리하고 다시 시도하세요.|저장할 곳이 부족해요. ERP에 넣은 자료를 정리하세요.|Storage is full. Clear records already entered in ERP.|Bộ nhớ đầy. Dọn các mục đã nhập ERP.|空间不足。请清理已录入ERP的记录。|ठाउँ छैन। ERP मा पठाइसकेका रेकर्ड सफा गर्नुहोस्।|พื้นที่เต็ม ล้างข้อมูลที่ลง ERP แล้ว|Penyimpanan penuh. Bersihkan data yang sudah masuk ERP.
날짜가 바뀌어 작업을 시작하지 않았습니다. 날짜와 작업 조건을 확인하세요.|날짜가 바뀌었어요. 다시 확인하세요.|The date changed. Check again.|Ngày đã đổi. Kiểm tra lại.|日期已变，请重新确认。|मिति बदलियो। फेरि जाँच्नुहोस्।|วันที่เปลี่ยนแล้ว โปรดตรวจอีกครั้ง|Tanggal berubah. Periksa lagi.
사진을 저장하지 못했습니다. 사진은 빼고 자료만 저장할까요?|사진을 저장하지 못했어요. 자료만 저장할까요?|Photo not saved. Save the record without it?|Không lưu được ảnh. Chỉ lưu dữ liệu?|无法保存照片。只保存记录吗？|फोटो सुरक्षित भएन। रेकर्ड मात्र राख्ने हो?|บันทึกภาพไม่ได้ บันทึกเฉพาะข้อมูลไหม|Foto gagal disimpan. Simpan catatan tanpa foto?
사진을 읽지 못했습니다. 다른 사진을 골라 주세요|사진을 열 수 없어요. 다른 사진을 고르세요.|Could not read photo. Choose another.|Không đọc được ảnh. Chọn ảnh khác.|无法读取照片。请选择其他照片。|फोटो खुलेन। अर्को छान्नुहोस्।|เปิดภาพไม่ได้ โปรดเลือกภาพอื่น|Foto tidak terbaca. Pilih foto lain.
보낼 자료|보낼 자료|Ready to send|Dữ liệu chờ gửi|待发送记录|पठाउने रेकर्ड|รายการรอส่ง|Siap dikirim
보내기|보내기|Send|Gửi|发送|पठाउनुहोस्|ส่ง|Kirim
보낼 자료가 없습니다|보낼 자료가 없어요|Nothing to send|Không có gì để gửi|暂无待发送记录|पठाउन केही छैन|ไม่มีรายการรอส่ง|Tidak ada yang perlu dikirim
빠진 내용 없음|모두 채웠습니다|All fields complete|Đã điền đủ|信息完整|विवरण पूरा|ข้อมูลครบ|Data lengkap
확인하고 보내기|확인하고 보내기|Review and send|Kiểm tra và gửi|核对并发送|जाँचेर पठाउनुहोस्|ตรวจและส่ง|Periksa dan kirim
ERP 열 순서|ERP 열 순서|ERP columns|Thứ tự cột ERP|ERP列顺序|ERP स्तम्भ क्रम|ลำดับคอลัมน์ ERP|Urutan kolom ERP
ERP 입력 미리 보기|ERP에 넣을 표|ERP preview|Xem trước bảng ERP|ERP预览|ERP तालिकाको झलक|ตัวอย่างตาราง ERP|Pratinjau ERP
같은 품목·LOT는 한 줄로 합치기|품목과 LOT가 같으면 한 줄로|Merge matching items and lots|Gộp cùng mặt hàng và cùng lô|合并相同物料且相同批号的行|एउटै वस्तु र लट एकै पङ्क्तिमा|รวมสินค้าและล็อตเดียวกันเป็นแถวเดียว|Gabung barang dan lot yang sama
열 순서 바꾸기|열 순서 바꾸기|Change columns|Đổi thứ tự cột|调整列顺序|स्तम्भ क्रम बदल्नुहोस्|เปลี่ยนลำดับคอลัมน์|Ubah urutan kolom
묶음 만들기|묶음 만들기|Create batch|Tạo gói|创建发送批次|समूह बनाउनुहोस्|สร้างชุดส่ง|Buat paket
1. 자료 옮기기|1. 자료 옮기기|1. Transfer data|1. Chuyển dữ liệu|1. 传输数据|1. डाटा सार्नुहोस्|1. ย้ายข้อมูล|1. Pindahkan data
엑셀 저장|엑셀 저장|Save Excel|Lưu Excel|保存Excel|एक्सेलमा राख्नुहोस्|บันทึก Excel|Simpan Excel
엑셀 다시 받기|엑셀 다시 받기|Save Excel again|Tải lại Excel|重新下载Excel|एक्सेल फेरि लिनुहोस्|รับ Excel อีกครั้ง|Unduh Excel lagi
엑셀 파일을 저장했습니다|엑셀 파일을 저장했어요|Excel file saved|Đã lưu tệp Excel|Excel文件已保存|एक्सेल फाइल सुरक्षित भयो|บันทึก Excel แล้ว|Berkas Excel disimpan
파일 공유|파일 보내기|Share files|Chia sẻ tệp|分享文件|फाइल पठाउनुहोस्|แชร์ไฟล์|Bagikan berkas
복사 (ERP 표에 붙여넣기용)|ERP에 붙일 표 복사|Copy rows for ERP|Sao chép dòng vào ERP|复制到ERP表格|ERP का पङ्क्ति प्रतिलिपि|คัดลอกแถวไป ERP|Salin baris untuk ERP
중계 PC로 보내기|중계 PC로 보내기|Send to relay PC|Gửi đến máy trung chuyển|发送至中转电脑|मध्यस्थ पीसीमा पठाउने|ส่งไปยังพีซีตัวกลาง|Kirim ke PC perantara
중계 PC 등록하기|중계 PC 연결|Link relay PC|Kết nối máy trung chuyển|绑定中转电脑|मध्यस्थ पीसी जोड्नुहोस्|เชื่อมพีซีตัวกลาง|Hubungkan PC perantara
암호화해서 보내기|잠가서 보내기|Send encrypted|Gửi có mã hóa|加密发送|गुप्तिकरण गरी पठाउनुहोस्|เข้ารหัสแล้วส่ง|Kirim terenkripsi
2. ERP에 넣은 뒤|2. ERP에 넣은 뒤|2. After ERP entry|2. Sau khi nhập ERP|2. 录入ERP后|2. ERP मा राखेपछि|2. หลังลง ERP|2. Setelah input ERP
묶음 되돌리기|묶음 풀기|Undo batch|Hủy gói|撤销批次|समूह खोल्नुहोस्|ยกเลิกชุด|Batalkan paket
ERP 입력 완료|ERP에 다 넣었어요|ERP entry complete|Đã nhập ERP|ERP录入完成|ERP दर्ता सकियो|ลง ERP ครบแล้ว|Input ERP selesai
ERP 완료|ERP 완료|Entered|Đã nhập|已录入|दर्ता पूरा|ลงแล้ว|Sudah masuk
지난 묶음 더 보기|지난 묶음 {n}개 더 보기|Show {n} older batches|Xem thêm {n} gói cũ|再显示{n}个旧批次|पुराना {n} समूह थप हेर्नुहोस्|ดูชุดเก่าอีก {n} ชุด|Lihat {n} paket lama lagi
완료 전 묶음|ERP에 넣을 묶음|Awaiting ERP entry|Chờ nhập ERP|待录入ERP|ERP मा राख्न बाँकी|รอลง ERP|Menunggu input ERP
완료|완료|Done|Xong|完成|सकियो|เสร็จ|Selesai
완료 표시 취소|완료 표시 지우기|Undo completion|Hủy đánh dấu xong|撤销完成|पूरा चिन्ह हटाउनुहोस्|เลิกทำเครื่องหมายเสร็จ|Batalkan status selesai
완료로 표시했습니다|완료로 표시했어요|Marked complete|Đã đánh dấu xong|已标记完成|पूरा चिन्ह लगाइयो|ทำเครื่องหมายเสร็จแล้ว|Ditandai selesai
대기|대기|Pending|Đang chờ|待处理|बाँकी|รอ|Tertunda
완료 전|완료 전|Not completed|Chưa hoàn tất|未完成|पूरा भएको छैन|ยังไม่เสร็จ|Belum selesai
전체|모두|All|Tất cả|全部|सबै|ทั้งหมด|Semua
모든 작업|모든 작업|All tasks|Mọi công việc|全部业务|सबै काम|ทุกงาน|Semua tugas
자료가 없습니다|자료가 없어요|No records|Chưa có dữ liệu|暂无记录|रेकर्ड छैन|ไม่มีรายการ|Tidak ada catatan
ERP 확인|ERP에 {n}줄을 모두 넣고 저장했나요?|Have you entered and saved all {n} rows in ERP?|Bạn đã nhập và lưu đủ {n} dòng trong ERP chưa?|已在ERP中录入并保存全部{n}行吗？|ERP मा सबै {n} पङ्क्ति राखेर सुरक्षित गर्नुभयो?|ลงและบันทึกใน ERP ครบทั้ง {n} แถวแล้วหรือยัง|Sudah memasukkan dan menyimpan semua {n} baris di ERP?
묶음 취소 확인|묶음을 풀고 다시 대기로 옮길까요? 이미 ERP에 넣었다면 두 번 들어갑니다. 취소하세요.|Return this batch to pending? If already entered in ERP, cancel to avoid duplicates.|Đưa gói về chờ? Nếu đã nhập ERP, hãy bấm hủy để tránh nhập trùng.|拆分批次并恢复为待处理吗？若已录入ERP，请取消以免重复。|समूहलाई बाँकीमा फर्काउने? ERP मा राखिसकेको भए दोहोरिन नदिन रद्द गर्नुहोस्।|คืนชุดไปรอส่งไหม ถ้าลง ERP แล้วให้กดยกเลิกเพื่อไม่ให้ซ้ำ|Kembalikan paket ke antrean? Jika sudah masuk ERP, pilih batal agar tidak ganda.
거래처 확인|ERP에 ‘{v}’로 똑같이 등록되어 있나요?|Is “{v}” registered exactly this way in ERP?|“{v}” có đúng như đã đăng ký trong ERP không?|ERP中登记的是“{v}”吗？|ERP मा “{v}” दुरुस्तै छ?|ใน ERP มีชื่อ “{v}” ตรงกันไหม|Apakah “{v}” terdaftar persis seperti ini di ERP?
그래도 계속할까요?|그래도 계속할까요?|Continue anyway?|Vẫn tiếp tục?|仍要继续吗？|तैपनि अघि बढ्ने हो?|ยังดำเนินการต่อไหม|Tetap lanjutkan?
현장에서 찍고, ERP로 보내기|찍고 ERP로 보내기|Scan and send to ERP|Quét và gửi ERP|现场扫码并发送至ERP|स्क्यान गरेर ERP मा पठाउनुहोस्|สแกนแล้วส่ง ERP|Pindai dan kirim ke ERP
눌러서 시작|눌러서 시작|Tap to start|Chạm để bắt đầu|点击开始|थिचेर सुरु गर्नुहोस्|แตะเพื่อเริ่ม|Ketuk untuk mulai
다른 작업|다른 일|Other tasks|Việc khác|其他业务|अरू काम|งานอื่น|Tugas lain
오늘 실적|오늘 만든 수|Made today|Sản xuất hôm nay|今日生产|आजको उत्पादन|ผลิตวันนี้|Produksi hari ini
입고·출고·이동·실사|받기·보내기·옮기기·세기|Receive, ship, transfer, count|Nhận, xuất, chuyển, kiểm kê|入库、出库、调拨、盘点|प्राप्ति, पठाउने, सार्ने, गन्ने|รับ จ่าย ย้าย นับ|Terima, kirim, pindah, hitung
생산실적·자재투입|만든 수량·쓴 자재|Production and material use|Sản xuất và dùng vật tư|生产和投料|उत्पादन र सामग्री प्रयोग|ผลิตและใช้วัสดุ|Produksi dan pemakaian bahan
고른 일에 맞춰 첫 화면이 바뀝니다. 설정에서 언제든 바꿀 수 있습니다.|자주 하는 일이 먼저 보여요. 설정에서 바꿀 수 있어요.|This sets your home screen. Change it later in Settings.|Màn hình chính sẽ đổi theo việc bạn chọn. Có thể đổi trong Cài đặt.|首页将按选择调整，可随时在设置中更改。|मुख्य पृष्ठ कामअनुसार बदलिन्छ। पछि सेटिङमा बदल्न सकिन्छ।|หน้าหลักจะเปลี่ยนตามงาน แก้ได้ในตั้งค่า|Beranda menyesuaikan tugas. Ubah nanti di Setelan.
먼저 ERP 품목을 가져오세요|ERP 품목을 먼저 넣으세요|Import ERP items first|Nhập mặt hàng từ ERP trước|请先导入ERP物料|पहिले ERP का वस्तु ल्याउनुहोस्|นำเข้าสินค้าจาก ERP ก่อน|Impor barang ERP dulu
품목이 있어야 바코드와 사진을 알아볼 수 있습니다. 처음이라면 샘플로 둘러봐도 됩니다.|품목이 있어야 사진과 바코드를 알아봐요. 예시로 연습해 보세요.|Add items to use barcodes and photos. You can try sample data first.|Cần danh sách hàng để nhận dạng mã và ảnh. Có thể thử dữ liệu mẫu.|识别条码和照片需要物料清单，可先试用示例数据。|बारकोड र फोटोका लागि वस्तु चाहिन्छ। नमुना प्रयोग गर्न सक्नुहुन्छ।|ต้องมีรายการสินค้าเพื่ออ่านบาร์โค้ดและภาพ ลองข้อมูลตัวอย่างก่อนได้|Tambahkan barang untuk mengenali kode dan foto. Coba data contoh dulu.
ERP 품목 가져오기|ERP 품목 가져오기|Import ERP items|Nhập hàng từ ERP|导入ERP物料|ERP वस्तु ल्याउनुहोस्|นำเข้าสินค้า ERP|Impor barang ERP
샘플로 둘러보기|예시로 연습하기|Try sample data|Thử dữ liệu mẫu|试用示例数据|नमुना चलाउनुहोस्|ลองข้อมูลตัวอย่าง|Coba data contoh
주로 하는 일 (첫 화면 구성)|주로 하는 일|Main job (home screen)|Việc chính (màn hình chính)|主要工作（首页）|मुख्य काम (गृह)|งานหลัก (หน้าหลัก)|Tugas utama (beranda)
쓰는 사람 (자료마다 함께 기록됨)|내 이름 (자료마다 기록)|Your name (saved on each record)|Tên bạn (lưu cùng mỗi mục)|使用者（每条记录都会保存）|नाम (हरेक रेकर्डमा)|ชื่อผู้ใช้ (เก็บในทุกรายการ)|Nama Anda (di setiap catatan)
기기 번호|기기 번호|Device ID|Mã thiết bị|设备编号|उपकरण नं.|รหัสอุปกรณ์|ID perangkat
· 여러 명이 써도 번호가 겹치지 않도록 이 기기에서 만든 모든 번호 앞에 붙습니다.|· 번호가 겹치지 않도록 맨 앞에 붙어요.|· Prefix for unique record numbers.|· Thêm vào đầu để tránh trùng mã.|· 用作编号前缀，避免重复。|· नम्बर नदोहोरियोस् भनेर अगाडि राखिन्छ।|· ใช้นำหน้าเลขรายการเพื่อไม่ให้ซ้ำ|· Awalan agar nomor tidak ganda.
잠금을 켰지만 사진을 모두 잠그지 못했습니다. 저장 공간을 비우고 앱을 다시 여세요.|잠금은 켰지만 사진을 다 잠그지 못했어요. 저장할 곳을 비우고 앱을 다시 여세요.|Lock is on, but some photos are not locked. Free up storage and reopen the app.|Đã bật khóa nhưng một số ảnh chưa được khóa. Hãy giải phóng bộ nhớ rồi mở lại ứng dụng.|已开启应用锁，但有照片尚未加密。请清理存储空间后重新打开应用。|लक सक्रिय भयो, तर केही फोटो लक भएनन्। भण्डारण खाली गरी एप फेरि खोल्नुहोस्।|เปิดล็อกแล้ว แต่ยังล็อกรูปไม่ครบ ล้างพื้นที่เก็บข้อมูลแล้วเปิดแอปใหม่|Kunci aktif, tetapi sebagian foto belum terkunci. Kosongkan penyimpanan lalu buka lagi aplikasi.
사진을 모두 잠그지 못했습니다. 저장 공간을 비우고 앱을 다시 여세요.|사진을 다 잠그지 못했어요. 저장할 곳을 비우고 앱을 다시 여세요.|Some photos are not locked. Free up storage and reopen the app.|Một số ảnh chưa được khóa. Hãy giải phóng bộ nhớ rồi mở lại ứng dụng.|有照片尚未加密。请清理存储空间后重新打开应用。|केही फोटो लक भएनन्। भण्डारण खाली गरी एप फेरि खोल्नुहोस्।|ยังล็อกรูปไม่ครบ ล้างพื้นที่เก็บข้อมูลแล้วเปิดแอปใหม่|Sebagian foto belum terkunci. Kosongkan penyimpanan lalu buka lagi aplikasi.
옛 앱 자료를 잠그지 못해 그대로 보일 수 있습니다. 저장 공간을 비우고 앱을 다시 여세요.|예전 앱 자료를 잠그지 못해 남이 볼 수 있어요. 저장할 곳을 비우고 앱을 다시 여세요.|Data from the old app is not locked and may be visible. Free up storage and reopen the app.|Dữ liệu của ứng dụng cũ chưa được khóa nên người khác có thể xem. Hãy giải phóng bộ nhớ rồi mở lại ứng dụng.|旧版应用的数据尚未加密，可能被他人看到。请清理存储空间后重新打开应用。|पुरानो एपको डाटा लक भएन, अरूले देख्न सक्छन्। भण्डारण खाली गरी एप फेरि खोल्नुहोस्।|ข้อมูลแอปเก่ายังไม่ถูกล็อก คนอื่นอาจเห็นได้ ล้างพื้นที่เก็บข้อมูลแล้วเปิดแอปใหม่|Data aplikasi lama belum terkunci dan mungkin terlihat. Kosongkan penyimpanan lalu buka lagi aplikasi.
앱 잠금 (PIN)|앱 잠금 (PIN)|App lock (PIN)|Khóa ứng dụng (PIN)|应用锁（PIN）|एप लक (PIN)|ล็อกแอป (PIN)|Kunci aplikasi (PIN)
켜짐|켬|On|Bật|已开启|चालू|เปิด|Aktif
꺼짐|끔|Off|Tắt|已关闭|बन्द|ปิด|Nonaktif
중계 PC 등록|중계 PC 연결|Link relay PC|Kết nối máy trung chuyển|绑定中转电脑|मध्यस्थ पीसी जोड्नुहोस्|เชื่อมพีซีตัวกลาง|Hubungkan PC perantara
창고·거래처·워크센터 목록|창고·거래처·작업장 목록|Warehouse, partner and work center lists|Kho, đối tác và trung tâm làm việc|仓库、往来单位和工作中心列表|गोदाम, साझेदार र कार्य केन्द्र|คลัง คู่ค้า และศูนย์งาน|Daftar gudang, mitra dan pusat kerja
인터넷 없는 곳에서도 쓰게 미리 받기|인터넷 끊기기 전에 받기|Download for offline use|Tải để dùng ngoại tuyến|下载以供离线使用|अफलाइन प्रयोगका लागि डाउनलोड|ดาวน์โหลดเพื่อใช้แบบออฟไลน์|Unduh untuk penggunaan offline
백업 저장 (품목·바코드·학습 사진 포함)|품목·바코드·학습 사진도 백업|Back up items, barcodes and reference photos|Sao lưu cả hàng, mã và ảnh mẫu|备份（含物料、条码和识别样本照片）|वस्तु, बारकोड र नमुना फोटो सहित ब्याकअप|สำรองข้อมูลรวมสินค้า บาร์โค้ด และภาพตัวอย่าง|Cadangkan termasuk barang, kode dan foto acuan
백업에서 가져오기|백업 불러오기|Restore backup|Khôi phục bản sao lưu|从备份恢复|ब्याकअप फर्काउनुहोस्|กู้คืนข้อมูล|Pulihkan cadangan
ERP 입력이 끝난 자료 지우기|ERP에 넣은 자료 지우기|Clear completed ERP records|Xóa mục đã nhập ERP|清除已录入ERP的记录|ERP मा राखिसकेका रेकर्ड हटाउनुहोस्|ล้างข้อมูลที่ลง ERP แล้ว|Hapus data yang sudah masuk ERP
샘플 지우기|예시 지우기|Clear samples|Xóa dữ liệu mẫu|清除示例|नमुना मेट्नुहोस्|ลบตัวอย่าง|Hapus contoh
샘플 자료 넣기|예시 넣기|Load sample data|Thêm dữ liệu mẫu|加载示例|नमुना राख्नुहोस्|เพิ่มข้อมูลตัวอย่าง|Muat contoh
전체 삭제|모두 지우기|Delete all data|Xóa mọi dữ liệu|删除全部数据|सबै डाटा मेट्नुहोस्|ลบข้อมูลทั้งหมด|Hapus semua data
앱 버전|앱 버전|App version|Phiên bản|应用版本|संस्करण|รุ่นแอป|Versi aplikasi
품목 가져오기|ERP에서 불러오기|Import from ERP|Nhập từ ERP|从ERP导入|ERP बाट ल्याउने|นำเข้าจาก ERP|Impor dari ERP
+ 직접 등록|+ 직접 넣기|+ Add item|+ Thêm hàng|+ 添加物料|+ थप्नुहोस्|+ เพิ่มสินค้า|+ Tambah
QR 라벨|QR 라벨|QR labels|Nhãn QR|二维码标签|QR लेबल|ป้าย QR|Label QR
품명·품번·규격·바코드|이름·품번·규격·바코드|Name, code, spec or barcode|Tên, mã, quy cách, mã vạch|名称、编号、规格、条码|नाम, कोड, आकार, बारकोड|ชื่อ รหัส สเปก บาร์โค้ด|Nama, kode, spesifikasi, kode batang
품목 미확인 — 눌러서 고르기|눌러서 품목 고르기|Tap to select an item|Chạm để chọn hàng|点击选择物料|वस्तु छान्न थिच्नुहोस्|แตะเพื่อเลือกสินค้า|Ketuk untuk memilih barang
이 바코드 연결을 지울까요?|바코드 연결을 지울까요?|Unlink this barcode?|Bỏ liên kết mã vạch này?|解除该条码关联吗？|यो बारकोडको सम्बन्ध हटाउने?|ยกเลิกการเชื่อมบาร์โค้ดนี้ไหม|Lepas kode batang ini?
이 휴대폰에서 중계 PC 등록을 지울까요? 다시 보내려면 새 QR로 등록하고 승인받아야 합니다.|연결을 끊을까요? 다시 쓰려면 새 QR과 승인이 필요해요.|Unlink this PC? A new QR and approval will be needed.|Ngắt kết nối? Cần mã QR mới và phê duyệt để kết nối lại.|解除绑定吗？再次使用需新二维码和批准。|सम्बन्ध हटाउने? फेरि नयाँ QR र स्वीकृति चाहिन्छ।|ยกเลิกการเชื่อมไหม ต้องใช้ QR ใหม่และขออนุมัติอีกครั้ง|Putuskan tautan? Perlu QR baru dan persetujuan untuk menyambung lagi.
복사는 제목 줄 없이 자료만 담습니다. ERP를 쓰는 PC에서는 엑셀 파일을 열어 자료 줄만 복사해 붙여넣으면 됩니다. 이 파일들은 암호화되지 않으니 회사에서 허용한 방법으로만 옮기세요.|첫 줄 제목은 빼고 자료만 복사하세요. 엑셀과 CSV는 잠겨 있지 않아요. 회사에서 허용한 방법으로만 옮기세요.|Copy only the data rows, without headers. Excel and CSV files are not encrypted. Transfer them only by approved methods.|Chỉ sao chép dữ liệu, bỏ dòng tiêu đề. Tệp Excel và CSV không được mã hóa. Chỉ chuyển theo cách được công ty cho phép.|仅复制数据行，不含表头。Excel和CSV文件未加密，请仅使用公司允许的方式传输。|शीर्षकबाहेकका डाटा मात्र प्रतिलिपि गर्नुहोस्। Excel र CSV फाइल सुरक्षित कोडमा छैनन्। कम्पनीले अनुमति दिएको माध्यम मात्र प्रयोग गर्नुहोस्।|คัดลอกเฉพาะข้อมูลไม่รวมหัวตาราง ไฟล์ Excel และ CSV ไม่ได้เข้ารหัส ให้ส่งด้วยวิธีที่บริษัทอนุญาตเท่านั้น|Salin hanya baris data tanpa judul. Berkas Excel dan CSV tidak dienkripsi. Gunakan hanya cara transfer yang disetujui perusahaan.
‘완료 전’에는 아직 보내지 않은 묶음도 있습니다. ERP에 저장한 뒤에만 완료로 표시하세요.|‘완료 전’에는 아직 보내지 않은 묶음도 있어요. ERP 저장을 확인한 뒤에만 완료를 누르세요.|Some batches have not been sent. Mark complete only after saving in ERP.|Có gói chưa gửi. Chỉ đánh dấu xong khi đã lưu trong ERP.|未完成的批次可能还未发送。请确认ERP已保存再标记完成。|नपठाएका समूह पनि छन्। ERP मा सुरक्षित गरेपछि मात्र पूरा चिन्ह लगाउनुहोस्।|บางชุดยังไม่ได้ส่ง ทำเครื่องหมายเสร็จเมื่อบันทึกใน ERP แล้วเท่านั้น|Beberapa paket belum dikirim. Tandai selesai hanya setelah disimpan di ERP.
암호화한 파일을 보내지 못했습니다. 원래 자료는 남아 있으니 등록과 저장 공간을 확인하세요.|파일을 보내지 못했어요. 등록과 저장 공간을 확인하세요.|Encrypted file not sent. Check registration and storage.|Chưa gửi được tệp mã hóa. Kiểm tra đăng ký và bộ nhớ.|加密文件发送失败，请检查绑定和存储空间。|सुरक्षित फाइल गएन। दर्ता र खाली ठाउँ जाँच्नुहोस्।|ส่งไฟล์เข้ารหัสไม่ได้ ตรวจการลงทะเบียนและพื้นที่จัดเก็บ|Berkas terenkripsi gagal dikirim. Periksa pendaftaran dan penyimpanan.
자료가 바뀌었습니다. 확인하고 다시 보내세요.|자료가 바뀌었어요. 확인하고 다시 보내세요.|Data changed. Check and resend.|Dữ liệu đã đổi. Kiểm tra rồi gửi lại.|数据已变，请核对后重发。|डाटा बदलियो। जाँचेर फेरि पठाउनुहोस्।|ข้อมูลเปลี่ยนแล้ว ตรวจแล้วส่งใหม่|Data berubah. Periksa dan kirim lagi.
완료 표시를 저장하지 못했습니다. 묶음은 남아 있으니 ERP에는 다시 넣지 마세요|완료 표시 실패. ERP에 다시 넣지 마세요.|Could not mark complete. Do not enter again in ERP.|Không đánh dấu xong được. Không nhập lại vào ERP.|未能标记完成，请勿重复录入ERP。|पूरा चिन्ह लागेन। ERP मा फेरि नराख्नुहोस्।|ทำเครื่องหมายเสร็จไม่ได้ อย่าลง ERP ซ้ำ|Gagal menandai selesai. Jangan masukkan lagi ke ERP.
복사하지 못했습니다. 묶음은 남아 있으니 엑셀로 저장하세요|복사 실패. 엑셀로 저장하세요.|Copy failed. Save Excel instead.|Không sao chép được. Hãy lưu Excel.|复制失败，请保存Excel文件。|प्रतिलिपि भएन। एक्सेलमा राख्नुहोस्।|คัดลอกไม่ได้ ให้บันทึก Excel|Gagal menyalin. Simpan Excel.
전체 삭제 확인|품목, 바코드, 학습 사진, 모은 자료가 모두 사라집니다. 보내지 않은 자료 {n}건도 지웁니다. 되돌릴 수 없습니다. 계속할까요?|Delete all items, barcode links, reference photos and records, including {n} unsent records? This cannot be undone.|Xóa tất cả hàng, liên kết mã, ảnh mẫu và dữ liệu, kể cả {n} mục chưa gửi? Không thể khôi phục.|删除所有物料、条码关联、识别照片和记录，包括{n}条未发送记录吗？此操作无法撤销。|सबै वस्तु, बारकोड लिङ्क, नमुना फोटो र {n} नपठाएका रेकर्डसहित सबै डाटा हटाउने? फिर्ता हुँदैन।|ลบสินค้า ลิงก์บาร์โค้ด ภาพตัวอย่างและข้อมูลทั้งหมด รวมรายการที่ยังไม่ส่ง {n} รายการไหม กู้คืนไม่ได้|Hapus semua barang, tautan kode, foto acuan dan catatan termasuk {n} yang belum dikirim? Tidak dapat dipulihkan.
없음|없음|None|Không có|无|छैन|ไม่มี|Tidak ada
지시 없음|지시 없음|No order|Không có lệnh|无指令|आदेश छैन|ไม่มีคำสั่งงาน|Tanpa perintah
찍은 뒤 작업 조건이 바뀌었습니다.|찍는 동안 조건이 바뀌었습니다.|Conditions changed while waiting for a scan.|Điều kiện đã thay đổi khi chờ quét.|等待扫描时条件已更改。|स्क्यान पर्खँदा सर्तहरू परिवर्तन भए।|เงื่อนไขเปลี่ยนระหว่างรอสแกน|Ketentuan berubah saat menunggu pemindaian.
바뀐 조건으로 이 건을 넣을까요?|바뀐 조건으로 넣을까요?|Add this entry with the new conditions?|Thêm mục này theo điều kiện mới?|按新条件添加此条记录吗？|नयाँ सर्तमा यो विवरण थप्ने हो?|เพิ่มรายการนี้ตามเงื่อนไขใหม่หรือไม่|Tambahkan entri ini dengan ketentuan baru?
방금 찍은 바코드는 저장되지 않았습니다. 조건을 확인하고 다시 찍으세요.|넣지 않았습니다. 조건을 보고 다시 찍으세요.|Scan not added. Check the conditions and scan again.|Chưa thêm lần quét này. Kiểm tra điều kiện rồi quét lại.|本次扫描未添加。请核对条件后重新扫描。|स्क्यान थपिएन। सर्तहरू जाँचेर फेरि स्क्यान गर्नुहोस्।|ไม่ได้เพิ่มรายการ ตรวจสอบเงื่อนไขแล้วสแกนอีกครั้ง|Hasil pemindaian belum ditambahkan. Periksa ketentuan dan pindai lagi.
정리 확인|ERP 입력 완료로 표시한 {n}건과 첨부 사진을 이 기기에서 지울까요?|Remove the {n} records marked as entered in ERP and their photos from this device?|Xóa {n} bản ghi đã đánh dấu nhập xong vào ERP và ảnh đính kèm khỏi thiết bị này?|从本机删除标为已录入ERP的{n}条记录及其附图吗？|ERP मा राखिएको भनी चिन्ह लगाएका {n} वटा विवरण र संलग्न फोटो यस यन्त्रबाट मेट्ने हो?|ลบ {n} รายการที่ทำเครื่องหมายว่าลง ERP แล้วพร้อมรูปที่แนบออกจากเครื่องนี้หรือไม่|Hapus {n} catatan yang ditandai sudah masuk ERP beserta foto terlampir dari perangkat ini?
품목 삭제 확인|‘{v}’ 품목과 연결한 바코드, 사진을 모두 지울까요?|Delete “{v}” along with its barcode links and photos?|Xóa “{v}” cùng các liên kết mã vạch và ảnh?|删除“{v}”及其关联的条码和照片吗？|“{v}” र यससँग जोडिएका बारकोड र फोटो मेट्ने हो?|ลบ “{v}” พร้อมบาร์โค้ดที่เชื่อมไว้และรูปภาพหรือไม่|Hapus “{v}” beserta tautan kode batang dan fotonya?
아직 안 내보냄|아직 안 내보냄|Not sent out yet|Chưa gửi đi|尚未发出|अझै पठाइएको छैन|ยังไม่ได้ส่งออก|Belum dikirim keluar
내보냄|내보냄|Sent out|Đã gửi đi|已发出|पठाइयो|ส่งออกแล้ว|Dikirim keluar
하루 넘은 자료|찍은 지 하루가 넘었는데 내보내지 않은 자료 {n}건|{n} records over 24 hours old not sent out|{n} mục quá 24 giờ chưa gửi đi|{n}条记录超过24小时未发出|२४ घण्टा नाघेका {n} रेकर्ड पठाइएका छैनन्|ข้อมูลเกิน 24 ชั่วโมงยังไม่ได้ส่งออก {n} รายการ|{n} catatan lebih dari 24 jam belum dikirim keluar
결과를 더 받을 수 없는 묶음|결과를 더 받을 수 없는 묶음|No more results for this batch|Gói này không nhận thêm kết quả|此批次无法再接收结果|यो समूहको थप नतिजा आउँदैन|ชุดนี้รับผลเพิ่มไม่ได้แล้ว|Paket ini tidak menerima hasil lagi
ERP 비고에서 아래 전송번호를 하나씩 찾아보세요. ERP에 있는 것만 표시하세요. 표시한 것은 완료로 남습니다.|ERP 비고에서 아래 번호를 하나씩 찾아보고, 있는 것만 표시하세요. 표시한 것은 완료로 남아요.|Look up each number below in the ERP remarks. Tick only those found in ERP. Ticked ones stay completed.|Tìm từng số dưới đây trong ghi chú ERP. Chỉ đánh dấu số có trong ERP. Số đã đánh dấu được coi là xong.|请在ERP备注中逐个查找以下编号，只勾选ERP中已有的。勾选的视为已完成。|तलका नम्बर ERP को टिप्पणीमा एक-एक गरी खोज्नुहोस्। ERP मा भेटिएकामा मात्र चिन्ह लगाउनुहोस्। चिन्ह लगाएका पूरा मानिन्छन्।|ค้นหาเลขด้านล่างทีละเลขในหมายเหตุ ERP ทำเครื่องหมายเฉพาะเลขที่มีใน ERP เลขที่ทำเครื่องหมายถือว่าเสร็จแล้ว|Cari tiap nomor di bawah pada catatan ERP. Centang hanya yang ada di ERP. Yang dicentang dianggap selesai.
나머지 자료를 대기로 옮기기|나머지를 대기로 옮기기|Move the rest to pending|Chuyển phần còn lại về chờ|将其余记录移回待处理|बाँकी रेकर्ड पर्खाइमा सार्नुहोस्|ย้ายที่เหลือกลับไปรอส่ง|Pindahkan sisanya ke antrean
갇힌 묶음 확인|ERP 비고에서 번호를 찾아보았나요? 표시하지 않은 번호 {n}개의 자료를 대기로 옮겨요. ERP에 이미 있으면 두 번 들어가니 취소하세요.|Did you look up the numbers in the ERP remarks? Records of the {n} unticked numbers return to pending. If already in ERP, cancel to avoid duplicates.|Bạn đã tìm các số trong ghi chú ERP chưa? Dữ liệu của {n} số chưa đánh dấu sẽ về chờ. Nếu đã có trong ERP, hãy bấm hủy để tránh nhập trùng.|已在ERP备注中查找过这些编号吗？未勾选的{n}个编号的记录将移回待处理。若ERP中已有，请取消以免重复。|ERP को टिप्पणीमा नम्बर खोज्नुभयो? चिन्ह नलगाएका {n} नम्बरका रेकर्ड बाँकीमा फर्किन्छन्। ERP मा पहिले नै भए दोहोरिन नदिन रद्द गर्नुहोस्।|ค้นหาเลขในหมายเหตุ ERP แล้วหรือยัง ข้อมูลของ {n} เลขที่ไม่ได้ทำเครื่องหมายจะกลับไปรอส่ง ถ้ามีใน ERP แล้วให้กดยกเลิกเพื่อไม่ให้ซ้ำ|Sudah mencari nomor di catatan ERP? Catatan dari {n} nomor yang tidak dicentang kembali ke antrean. Jika sudah ada di ERP, pilih batal agar tidak ganda.
모두 ERP에 있는 것으로 하고 이 묶음을 끝낼까요?|모두 ERP에 있는 것으로 하고 이 묶음을 끝낼까요?|Treat all as already in ERP and close this batch?|Coi như tất cả đã có trong ERP và kết thúc gói này?|全部视为已在ERP中并结束此批次吗？|सबै ERP मा छन् भनी यो समूह टुङ्ग्याउने?|ถือว่ามีใน ERP ครบแล้วและปิดชุดนี้ไหม|Anggap semua sudah ada di ERP dan tutup paket ini?
벌써 옮겼거나 자료가 서로 달라 옮기지 않았습니다. 모은 자료를 확인하세요|벌써 옮겼거나 자료가 서로 달라 옮기지 않았어요. 모은 자료를 확인하세요|Not moved: already moved or records do not match. Check your records.|Không chuyển: đã chuyển hoặc dữ liệu không khớp. Hãy kiểm tra dữ liệu.|未移动：已移动过或记录不一致。请检查记录。|सारिएन: पहिले नै सारिएको वा रेकर्ड मिलेन। रेकर्ड जाँच्नुहोस्।|ไม่ได้ย้าย: ย้ายแล้วหรือข้อมูลไม่ตรงกัน ตรวจสอบรายการ|Tidak dipindahkan: sudah dipindahkan atau tidak cocok. Periksa catatan.
대기 상태로 되돌렸습니다|다시 대기로 옮겼어요|Returned to pending|Đã đưa về chờ|已恢复为待处理|बाँकीमा फर्काइयो|คืนไปรอส่งแล้ว|Dikembalikan ke antrean
ERP에 없는 품번|ERP에 없는 품번|Item code not in ERP|Mã hàng không có trong ERP|ERP中没有该物料编号|ERP मा नभएको वस्तु कोड|ไม่มีรหัสสินค้านี้ใน ERP|Kode barang tidak ada di ERP
거래처나 창고가 다름|거래처나 창고가 달라요|Wrong partner or warehouse|Sai đối tác hoặc kho|往来单位或仓库不符|साझेदार वा गोदाम मिलेन|คู่ค้าหรือคลังไม่ตรง|Mitra atau gudang tidak cocok
수량이나 LOT가 이상함|수량이나 LOT가 이상해요|Check the quantity or LOT|Số lượng hoặc LOT bất thường|数量或LOT异常|परिमाण वा LOT मिलेन|จำนวนหรือ LOT ผิดปกติ|Jumlah atau LOT tidak wajar
빠진 칸이 있음|빠진 칸이 있어요|Some fields are missing|Thiếu ô dữ liệu|有漏填项|केही कोठा खाली छन्|มีช่องที่ยังไม่ได้กรอก|Ada kolom yang kosong
`.trim().split('\n').map(line=>{
  const [key,...values]=line.split('|');
  return [key,values];
}));

// 제목에 품목명이 들어가는 창과 입력값, 표, 인쇄물은 대상에서 뺀다.
const targets=[
  '#title','#sub','#view .task small','#view [data-act=lock]>span','#nav button','#cam-title','#cam-msg','#cam-mode button','#cam-search','#cam-file','#cam-plus','#cam-ok','#toast',
  '#view>h3','#view .task b','#view .pickg b','#view .pickg small','#view .card small','#view .card b span',
  '#view [data-act=start]:not(.task)','#view [data-act=group]','#view .more-t>summary','#view .more-t>summary>b',
  '#view .missb','#view .out','#view .badge','#view [data-act=mk] .main>*','#view .amt small','#view [data-act=rs]','#view [data-act=rt]',
  '#view .menu>button[data-act]:not([data-act=extra])','#view .empty','#view>.box>p','#view>.box>p>b',
  '#view>.box>label','#view>.box>.lbl','#view .btns>.btn[data-act]','#view>.note',
  '.sheet:has(#h-ok,#e-qty,#b-go,#x-un,#b-l,#b-map) .sh h2',
  '.sheet :is(.body,.sheet-scroll)>.f','.sheet :is(.body,.sheet-scroll)>.f>b','.sheet :is(.body,.sheet-scroll)>.lbl','.sheet :is(.body,.sheet-scroll)>.note','.sheet :is(.body,.sheet-scroll)>.chk',
  '.sheet:has(#e-qty) details>summary','.sheet:has(#e-qty) details .f','.sheet :is(.body,.sheet-scroll)>h3','.sheet :is(.body,.sheet-scroll)>.empty','.sheet :is(.body,.sheet-scroll)>.warnbox',
  '.sheet :is(.body,.sheet-scroll)>.btns>.btn[id]','.sheet .box>p','.sheet .btns>[data-act=relay]','.sheet [data-d="0"]','.sheet [data-nm]','#e-item.none b'
].join(',');
const attributes=['aria-label','placeholder'];
const attrTargets='button[aria-label],input[placeholder]';

export default api=>{
  let index=Math.max(0,languages.findIndex(([code])=>code===api.read()));
  let saving=false;
  const prior=new WeakMap(),numeric=new WeakSet();
  const translate=key=>words.get(key)?.[index]||key;
  function phrase(text){
    if(words.has(text))return translate(text);
    const reset=text.match(/^품목, 바코드 연결, 학습 사진, 모은 자료를 모두 지웁니다\.(?:\nERP에 보내지 않은 자료 (\d+)건도 사라집니다\.)?\n되돌릴 수 없습니다\. 계속할까요\?$/);
    const clean=text.match(/^ERP 입력 완료로 표시한 (\d+)건과 첨부 사진을 이 기기에서 지울까요\?$/);
    if(clean)return translate('정리 확인').replace('{n}',clean[1]);
    const item=text.match(/^'(.+)'을\(를\) 삭제할까요\? 연결한 바코드와 사진도 함께 삭제됩니다\.$/s);
    if(item)return translate('품목 삭제 확인').replace('{v}',()=>item[1]);
    if(reset)return translate('전체 삭제 확인').replace('{n}',reset[1]||'0');
    if(text==='켜짐 ›'||text==='꺼짐 ›')return translate(text.slice(0,2))+' ›';
    if(text.startsWith('다른 작업 (')&&text.endsWith(')')){
      return translate('다른 작업')+' ('+text.slice(7,-1).split(' · ').map(translate).join(' · ')+')';
    }
    let m;
    if((m=text.match(/^(.*) \*$/)))return translate(m[1])+' *';
    if((m=text.match(/^(.* 수량)( \(.+\))$/s)))return translate(m[1])+m[2];
    if((m=text.match(/^(.+) 찍기$/))&&words.has(m[1]))return translate(m[1])+' · '+translate('찍기');
    if((m=text.match(/^(\S+) (작업 조건|보내기)$/))&&words.has(m[1]))return translate(m[1])+' · '+translate(m[2]);
    if((m=text.match(/^(\S+) (\d{6}-B?\d+)$/))&&words.has(m[1]))return translate(m[1])+' '+m[2];
    if((m=text.match(/^(\d+)건 확인하고 보내기$/)))return translate('확인하고 보내기')+' ('+m[1]+')';
    if((m=text.match(/^(\d+)건 묶음 만들기 \(보내기 전\)$/)))return translate('묶음 만들기')+' ('+m[1]+')';
    if((m=text.match(/^지난 묶음 (\d+)개 더 보기$/)))return translate('지난 묶음 더 보기').replace('{n}',m[1]);
    if((m=text.match(/^내보냄 ([\d :-]+)$/)))return translate('내보냄')+' '+m[1];
    if((m=text.match(/^⚠ 하루 넘게 내보내지 않은 자료 (\d+)건 ›$/)))return '⚠ '+translate('하루 넘은 자료').replace('{n}',m[1])+' ›';
    if((m=text.match(/^대기 (\d+)$/)))return translate('대기')+' '+m[1];
    if((m=text.match(/^⚠ 품목을 확인하지 못한 자료 (\d+)건 ›$/)))return '⚠ '+translate('품목 미확인')+' '+m[1]+' ›';
    if(/^⚠ 저장 공간이 거의 찼습니다/.test(text))return '⚠ '+translate('저장 공간 참')+' ›';
    if((m=text.match(/^불량 ([\d,.]+)$/)))return translate('불량 수량')+' '+m[1];
    if((m=text.match(/^(\d+)줄을 ERP에 모두 저장한 경우에만 확인을 누르세요\. 이 묶음을 완료로 표시할까요\?$/)))return translate('ERP 확인').replace('{n}',m[1]);
    if(text==='확인을 누르면 묶음이 풀리고 자료가 대기로 돌아갑니다.\nERP에 이미 입력했다면 두 번 들어갈 수 있으니 취소하세요.')return translate('묶음 취소 확인');
    if((m=text.match(/^ERP 비고에서 전송번호를 찾아보았나요\?\n표시하지 않은 전송번호 (\d+)개의 자료를 대기로 옮깁니다\. /)))return translate('갇힌 묶음 확인').replace('{n}',m[1]);
    if((m=text.match(/^ERP에 '(.+)'[(]으[)]로 똑같이 등록되어 있나요\?$/s)))return translate('거래처 확인').replace('{v}',()=>m[1]);
    if((m=text.match(/^(.+)\n그래도 계속할까요\?$/s)))return m[1]+'\n'+translate('그래도 계속할까요?');

    if((m=text.match(/^([^·]+) · (.+) ✔$/))&&Object.values(LISTS).includes(m[1]))return translate(m[1])+' · '+m[2]+' ✔';
    if((m=text.match(/^작업 조건: (.*?)( \(눌러서 수정\))?$/s)))return translate('작업 조건')+' · '+m[1];
    if((m=text.match(/^(1\. )?중계 PC로 보내기$/)))return (m[1]||'')+translate('중계 PC로 보내기');
    if((m=text.match(/^🔒 암호화해서 보내기 \(ERP 저장 (\d+)번\)$/)))return '🔒 '+translate('암호화해서 보내기')+' (ERP × '+m[1]+')';
    return text;
  }
  function original(node,key,value,off){
    let record=prior.get(node);
    if(!record){record={};prior.set(node,record);}
    const prev=record[key],raw=prev&&prev.display===value?prev.raw:value;
    const source=raw.trim();
    let display=raw;
    if(!off&&node.parentElement?.id==='sub'&&(S.device||S.group)){
      const group=GROUPS[S.group]?.l;
      if(group&&raw===subText())display=[translate(group),S.device].filter(Boolean).join(' · ');
    }else if(!off&&source)display=raw.replace(source,()=>phrase(source));
    record[key]={raw,display};
    return display;
  }
  function repaint(off=false){
    observer.disconnect();
    document.documentElement.lang=off?'ko':languages[index][0];
    document.documentElement.classList.toggle('langs-on',!off);
    // 브라우저의 숫자·날짜 입력은 기존 한국어 기준을 유지한다.
    for(const e of document.querySelectorAll('input[type=number],input[type=date]')){
      if(!off&&!e.hasAttribute('lang')){numeric.add(e);e.lang='ko';}
      if(off&&numeric.has(e)&&e.lang==='ko')e.removeAttribute('lang');
    }
    for(const el of document.querySelectorAll(targets)){
      if(!off&&el.matches('.task small')&&S.head[el.closest('.task').dataset.k])continue;
      for(const n of el.childNodes)if(n.nodeType===Node.TEXT_NODE){
        const value=original(n,'text',n.data,off);
        if(n.data!==value)n.data=value;
      }
    }
    for(const e of document.querySelectorAll(attrTargets))for(const key of attributes){
      const value=e.getAttribute(key);
      if(value){
        const next=original(e,key,value,off);
        if(next!==value)e.setAttribute(key,next);
      }
    }
    if(!off)observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  }
  const observer=new MutationObserver(api.guard(()=>repaint()));
  return {
    start:()=>repaint(),stop:()=>repaint(true),resume:()=>repaint(),
    dialog:text=>phrase(text),
    more(){
      return '<label class="langs-row"><span>'+translate('화면 언어')+'</span><select id="langs-select" dir="ltr">'+
        languages.map(([code,name],i)=>'<option lang="'+code+'" value="'+code+'"'+(i===index?' selected':'')+'>'+name+'</option>').join('')+
        '</select></label>';
    },
    settingsForm(){
      const pick=document.getElementById('langs-select');
      pick.disabled=saving;
      pick.onchange=api.guard(async()=>{
        const next=languages.findIndex(([code])=>code===pick.value);
        if(saving||pick.disabled||next<0)return;
        pick.disabled=saving=true;
        const saved=await api.save(languages[next][0]);
        if(!api.active())return;
        saving=false;
        if(saved)index=next;
        // 저장을 기다리며 옮겨 간 화면과 작성 중인 칸은 다시 만들지 않는다.
        const current=document.getElementById('langs-select');
        if(current){
          current.disabled=false;
          current.value=languages[index][0];
          current.previousElementSibling.textContent=translate('화면 언어');
        }
        if(!saved){toast('저장 실패');return;}
        repaint();
      });
    }
  };
};
