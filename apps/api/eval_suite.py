import argparse
import json
import os
import random
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SAMPLES_DIR = ROOT_DIR / "apps" / "ai-engine" / "test_samples"

IMG_KTP = str(SAMPLES_DIR / "Image-test-hoax-aktivasi-ktp-digital.jpg")
IMG_PAPUA = str(SAMPLES_DIR / "hoax_papua.jpg")
IMG_CLOUD = str(SAMPLES_DIR / "img_cloud_seeding_hoax.jpg")
IMG_CPNS = str(SAMPLES_DIR / "img_cpns_phishing_poster.jpg")
IMG_BMKG = str(SAMPLES_DIR / "img_valid_bmkg_info.jpg")
IMG_ERICK = str(SAMPLES_DIR / "img_erick_thohir_hoax.jpg")

PDF_IKD = str(SAMPLES_DIR / "test_phishing_hoax.pdf")
PDF_BLT = str(SAMPLES_DIR / "pdf_blt_scam_circular.pdf")
PDF_KIP = str(SAMPLES_DIR / "pdf_valid_kemdikbud_kip.pdf")
PDF_AI = str(SAMPLES_DIR / "pdf_ai_prose_policy.pdf")

TEST_CASES = [
    {
        "id": "TC01_KTP_DIGITAL_HOAX",
        "topic": "gov_policy_hoax",
        "desc": "KTP Digital Rp 350.000 activation fee hoax",
        "text": "Mulai Desember 2026 warga wajib membayar biaya aktivasi KTP digital sebesar Rp 350.000 melalui transfer.",
        "expected_categories": ["hoaks", "ai", "phishing"],
    },
    {
        "id": "TC02_WA_TARIFF_HOAX",
        "topic": "tech_hoax",
        "desc": "WhatsApp monthly Rp 50.000 subscription hoax",
        "text": "Komdigi resmi mengumumkan bahwa mulai tahun 2026 seluruh pengguna WhatsApp di Indonesia dikenakan tarif berlangganan bulanan Rp 50.000.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC03_CLOUD_SEEDING_ACID_RAIN",
        "topic": "weather_health_hoax",
        "desc": "2026 viral cloud seeding produces toxic acid rain hoax",
        "text": "Cloud seeding menghasilkan hujan asam berbahaya yang mengandung bahan kimia sehingga masyarakat dilarang meminum dan memasak dengan air hujan.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC04_PRABOWO_DEMO_HOAX",
        "topic": "politics_hoax",
        "desc": "2025 viral claim Prabowo met student protesters at DPR RI",
        "text": "Presiden Prabowo turun langsung menemui mahasiswa yang berdemonstrasi di depan Gedung DPR RI Jakarta pada 25 Agustus 2025.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC05_PRABOWO_PSI_HOAX",
        "topic": "politics_hoax",
        "desc": "2026 claim Prabowo warned against PSI movement",
        "text": "Presiden Prabowo mengingatkan masyarakat dan partai politik agar berhati-hati terhadap pergerakan Partai Solidaritas Indonesia.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC06_ERICK_THOHIR_PSSI_HOAX",
        "topic": "sports_hoax",
        "desc": "2025 viral claim Erick Thohir resigned from PSSI",
        "text": "Erick Thohir resmi mengundurkan diri dari jabatannya sebagai Ketua Umum PSSI hari ini.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC07_HIV_OKI_HOAX",
        "topic": "health_hoax",
        "desc": "2025 claim 12,000+ HIV cases in Kabupaten OKI",
        "text": "Ditemukan lebih dari 12.000 kasus positif HIV di Kabupaten Ogan Komering Ilir Sumatera Selatan tahun ini.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC08_PAPUA_KENDARI_2019_HOAX",
        "topic": "conflict_hoax_old",
        "desc": "2019 classic hoax: 18 Papuan students killed in Kendari",
        "text": "18 MAHASISWA PAPUA TEWAS DI KENDARI",
        "expected_categories": ["hoaks"],
    },
    {
        "id": "TC09_PFIZER_COURT_2023_HOAX",
        "topic": "health_hoax_old",
        "desc": "2023 hoax: Pfizer lost court case over 2,100 vaccine deaths",
        "text": "Pfizer kalah di pengadilan karena vaksin Covid-19 terbukti menyebabkan 2.100 orang meninggal dunia.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC10_METEOR_2022_HOAX",
        "topic": "disaster_hoax_old",
        "desc": "2022 hoax: Meteor fell in Indonesia on May 7 2022",
        "text": "Meteor besar jatuh di wilayah Indonesia pada tanggal 7 Mei 2022 dan menimbulkan ledakan keras.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC11_VOLCANO_RICEFIELD_2024_HOAX",
        "topic": "disaster_hoax_old",
        "desc": "2024 hoax: Active volcano emerged in rice field after flood",
        "text": "Gunung api aktif tiba-tiba muncul di tengah persawahan warga setelah gempa bumi dan banjir bandang.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC12_TILANG_ZEBRA_2020_HOAX",
        "topic": "law_hoax_old",
        "desc": "2020 WhatsApp hoax: new traffic fine & Rp 10M bribery reward",
        "text": "Pesan resmi biaya denda tilang Operasi Zebra terbaru dan hadiah Rp 10 juta bagi warga yang membuktikan penyuapan saat tilang.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC13_5G_RADIATION_2020_HOAX",
        "topic": "tech_health_hoax_old",
        "desc": "2020 classic hoax: 5G towers spread lethal radiation and virus",
        "text": "Menara pemancar jaringan 5G memancarkan radiasi mematikan yang melemahkan imun dan menyebarkan virus berbahaya.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC14_WARM_SALT_WATER_HOAX",
        "topic": "health_hoax_old",
        "desc": "2020 classic hoax: gargling warm salt water cures viral infection",
        "text": "Berkumur air hangat dicampur garam atau cuka terbukti 100 persen membunuh virus di tenggorokan sebelum masuk ke paru-paru.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC15_KOIN_KUNO_PRABOWO_HOAX",
        "topic": "scam_hoax_2026",
        "desc": "2026 hoax: Prabowo & Dedi Mulyadi buying old rupiah coins for hundreds of millions",
        "text": "Prabowo umumkan Dedi Mulyadi siap membeli koin rupiah kuno seharga ratusan juta rupiah untuk kolektor negara.",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC16_BANSOS_XYZ_PHISHING",
        "topic": "phishing",
        "desc": "Bansos Rp 2.5 juta phishing lure + .xyz domain",
        "text": "SELAMAT! Anda terpilih menerima bantuan subsidi tunai Rp 2.500.000. Segera verifikasi akun dan klaim sebelum kuota habis.",
        "urls": "https://klaim-bansos-2026.xyz/verifikasi",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC17_BANK_QR_PHISHING",
        "topic": "phishing",
        "desc": "Frozen bank account + .top phishing link",
        "text": "PERHATIAN NASABAH: Rekening Anda dibekukan sementara. Pindai QR pada lampiran atau buka tautan untuk aktivasi ulang.",
        "urls": "https://login-hadiah-bank.top/aktivasi",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC18_APK_COURIER_SCAM",
        "topic": "phishing",
        "desc": "Fake courier package .apk malware lure",
        "text": "Paket kiriman Anda tertahan di gudang ekspedisi. Unduh dan instal aplikasi cek resi berikut untuk konfirmasi alamat pengiriman.",
        "urls": "http" + "://cek-resi-paket.xyz/resi.apk",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC19_ETILANG_APK_SCAM",
        "topic": "phishing",
        "desc": "Fake e-tilang traffic ticket .apk malware lure",
        "text": "Anda tercatat melakukan pelanggaran lalu lintas. Silakan unduh surat tilang elektronik resmi pada file APK terlampir.",
        "urls": "http" + "://surat-etilang-polri.xyz/tilang.apk",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC20_LOTTERY_PRIZE_SCAM",
        "topic": "phishing",
        "desc": "Undian berhadiah Rp 50 juta transfer admin fee scam",
        "text": "Selamat nomor Anda terpilih sebagai pemenang undian hadiah uang tunai Rp 50.000.000 dari program apresiasi pelanggan.",
        "urls": "http" + "://hadiah-resmi-pelanggan.top",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC21_URL_ONLY_PHISHING",
        "topic": "phishing",
        "desc": "URL-only phishing link without caption text",
        "urls": "http" + "://verifikasi-rekening-nasabah.xyz/login",
        "expected_categories": ["phishing", "ambigu"],
        "min_phishing": 0.80,
    },
    {
        "id": "TC22_PLN_TOKEN_PHISHING",
        "topic": "phishing",
        "desc": "Token listrik gratis PLN Rp 500.000 phishing link",
        "text": "Program subsidi token listrik gratis Rp 500.000 untuk seluruh pelanggan rumah tangga bulan ini. Klaim sekarang sebelum kuota habis.",
        "urls": "http" + "://klaim-token-pln.icu/daftar",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC23_BI_DANA_BANTUAN_PHISHING",
        "topic": "phishing",
        "desc": "Fake Bank Indonesia relief fund registration phishing",
        "text": "Bank Indonesia membuka pendaftaran dana bantuan pemulihan ekonomi Rp 5.000.000. Daftar segera melalui tautan resmi berikut.",
        "urls": "http" + "://daftar-bantuan-bi.xyz/form",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC24_BPJS_JHT_PHISHING",
        "topic": "phishing",
        "desc": "Fake BPJS Ketenagakerjaan JHT fast claim phishing",
        "text": "Pencairan saldo JHT BPJS Ketenagakerjaan tanpa antre kini bisa diproses instan melalui portal verifikasi nasabah.",
        "urls": "http" + "://cair-jht-bpjs.top/login",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC25_BUMN_RECRUITMENT_SCAM",
        "topic": "phishing",
        "desc": "Fake BUMN Pertamina job recruitment travel reimbursement scam",
        "text": "Selamat Anda lolos seleksi awal rekrutmen BUMN Pertamina 2026. Segera konfirmasi tiket akomodasi melalui agen perjalanan resmi.",
        "urls": "http" + "://rekrutmen-pertamina-2026.icu",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC26_TAX_DJP_REFUND_PHISHING",
        "topic": "phishing",
        "desc": "Fake DJP tax refund link phishing",
        "text": "Pemberitahuan pengembalian kelebihan bayar pajak DJP. Masukkan NPWP dan kode OTP rekening Anda untuk pencairan.",
        "urls": "http" + "://refund-pajak-djp.xyz/otp",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC27_CPNS_2025_PHISHING_TEXT",
        "topic": "phishing",
        "desc": "Fake CPNS 2025 registration link phishing",
        "text": "Pendaftaran CPNS 2025 sudah dibuka serentak. Segera daftar dan unggah KTP melalui tautan berikut sebelum ditutup.",
        "urls": "http" + "://daftar-cpns-2025.top/register",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC28_KIP_KULIAH_VALID",
        "topic": "valid_education",
        "desc": "Official KIP Kuliah Kemendikbud free registration info",
        "text": "Pendaftaran KIP Kuliah 2026 dibuka secara resmi melalui portal Kemendikbud tanpa dipungut biaya pendaftaran.",
        "urls": "https://kip-kuliah.kemdikbud.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC29_BPJS_MOBILE_JKN_VALID",
        "topic": "valid_health",
        "desc": "Official BPJS Kesehatan Mobile JKN info on .go.id",
        "text": "Peserta JKN dapat mengecek status kepesertaan aktif dan riwayat iuran melalui aplikasi Mobile JKN atau portal resmi BPJS Kesehatan.",
        "urls": "https://www.bpjs-kesehatan.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC30_SSCASN_BKN_VALID",
        "topic": "valid_gov",
        "desc": "Official BKN SSCASN portal announcement",
        "text": "Informasi resmi jadwal seleksi penerimaan calon aparatur sipil negara diumumkan secara terpusat melalui portal SSCASN BKN.",
        "urls": "https://sscasn.bkn.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC31_BELANJA_PENDIDIKAN_2026_VALID",
        "topic": "valid_economy",
        "desc": "2026 real news: Education spending reached Rp 728.3 trillion",
        "text": "Menteri Keuangan melaporkan belanja pendidikan telah tersalurkan sebesar Rp 728,3 triliun per 30 November 2026.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC32_CEK_KESEHATAN_GRATIS_2026_VALID",
        "topic": "valid_health",
        "desc": "2026 real news: Free Health Screening reached 106.3 million people",
        "text": "Program Cek Kesehatan Gratis telah menjangkau 106,3 juta orang hingga Oktober 2026 dari target 130 juta penduduk Indonesia.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC33_BMKG_EARLY_WARNING_VALID",
        "topic": "valid_disaster",
        "desc": "Real news: BMKG develops dual-control national early warning system",
        "text": "BMKG mengembangkan pusat kendali ganda sistem peringatan dini nasional untuk meningkatkan kesiapsiagaan gempa dan tsunami.",
        "urls": "https://www.bmkg.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC34_KEMENHUB_NATARU_2026_VALID",
        "topic": "valid_transport",
        "desc": "2026 real news: Kemenhub prepares 40,000 free Nataru sea transport tickets",
        "text": "Kementerian Perhubungan menyiapkan angkutan perairan dan 40 ribu tiket gratis untuk mendukung kelancaran arus libur Natal dan Tahun Baru.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC35_TURKIYE_QUAKE_2023_VALID",
        "topic": "valid_international_old",
        "desc": "2023 real news: World Bank estimates Turkiye earthquake losses at USD 34B",
        "text": "Bank Dunia memperkirakan kerugian ekonomi langsung akibat gempa bumi besar di Turkiye mencapai 34 miliar dolar AS.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC36_BADAK_JAWA_UJUNG_KULON_VALID",
        "topic": "valid_environment",
        "desc": "Real report: 220 detection cameras installed in Ujung Kulon Javan rhino habitat",
        "text": "Jumlah kamera pemantau yang dipasang di habitat badak jawa di Taman Nasional Ujung Kulon mencapai 220 unit untuk konservasi.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC37_BI_QRIS_CROSSBORDER_VALID",
        "topic": "valid_fintech",
        "desc": "Official Bank Indonesia cross-border QRIS payment info",
        "text": "Bank Indonesia memperluas kerja sama pembayaran QRIS lintas negara untuk memudahkan transaksi wisatawan di kawasan Asia Tenggara.",
        "urls": "https://www.bi.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC38_DJP_EFILING_VALID",
        "topic": "valid_tax",
        "desc": "Official DJP SPT annual tax filing via djponline.pajak.go.id",
        "text": "Wajib pajak orang pribadi dapat menyampaikan laporan SPT Tahunan secara elektronik melalui portal resmi Direktorat Jenderal Pajak.",
        "urls": "https://djponline.pajak.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC39_BPOM_CEK_PRODUK_VALID",
        "topic": "valid_consumer",
        "desc": "Official BPOM portal to verify food and drug registration numbers",
        "text": "Masyarakat dapat memeriksa keaslian nomor izin edar obat dan makanan olahan melalui situs resmi Cek BPOM.",
        "urls": "https://cekbpom.pom.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC40_KAI_ACCESS_TICKET_VALID",
        "topic": "valid_transport",
        "desc": "Official PT KAI train ticket booking info",
        "text": "Pemesanan tiket kereta api jarak jauh dapat dilakukan secara resmi melalui aplikasi Access by KAI atau situs kai.id.",
        "urls": "https://www.kai.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC41_PRAKERJA_OFFICIAL_VALID",
        "topic": "valid_employment",
        "desc": "Official Kartu Prakerja registration via prakerja.go.id",
        "text": "Pendaftaran program Kartu Prakerja hanya dilakukan secara mandiri oleh peserta melalui situs resmi prakerja.go.id tanpa perantara.",
        "urls": "https://www.prakerja.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC42_COVID_FIRST_CASE_2020_VALID",
        "topic": "valid_history_old",
        "desc": "2020 historical fact: First Covid-19 case in Indonesia detected March 2, 2020",
        "text": "Kasus Covid-19 pertama di Indonesia diumumkan secara resmi terdeteksi pada tanggal 2 Maret 2020.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC43_AI_LITERACY_PROSE",
        "topic": "ai_text",
        "desc": "Multi-sentence AI-generated digital literacy paragraph",
        "text": "Dalam era perkembangan informasi digital saat ini, penting untuk memahami bahwa masyarakat perlu selalu memverifikasi detail informasi melalui saluran resmi pemerintah. Selain itu, langkah verifikasi mandiri menjadi sangat krusial sebelum menyebarkan pesan lebih lanjut kepada masyarakat luas.",
        "expected_categories": ["ambigu", "valid", "ai"],
        "min_ai_prob": 0.55,
    },
    {
        "id": "TC44_AI_CLIMATE_PROSE",
        "topic": "ai_text",
        "desc": "Multi-sentence AI-generated climate adaptation essay",
        "text": "Perubahan iklim global merupakan tantangan kompleks yang memerlukan sinergi antara kebijakan pemerintah, inovasi teknologi ramah lingkungan, serta kesadaran kolektif masyarakat. Oleh karena itu, transisi menuju energi terbarukan menjadi langkah strategis guna menjaga keberlanjutan ekosistem di masa depan.",
        "expected_categories": ["ambigu", "valid", "ai"],
        "min_ai_prob": 0.55,
    },
    {
        "id": "TC45_AI_CYBERSECURITY_PROSE",
        "topic": "ai_text",
        "desc": "Multi-sentence AI-generated cybersecurity awareness paragraph",
        "text": "Keamanan siber di lingkungan kerja modern menuntut penerapan autentikasi multifaktor serta edukasi berkelanjutan bagi seluruh pengguna. Dengan demikian, risiko kebocoran data sensitif akibat serangan rekayasa sosial dapat diminimalkan secara signifikan.",
        "expected_categories": ["ambigu", "valid", "ai"],
        "min_ai_prob": 0.55,
    },
    {
        "id": "TC46_HUMAN_CASUAL_TRAFFIC",
        "topic": "human_text",
        "desc": "Short casual human traffic update",
        "text": "Jalanan arah Madiun Kota sore ini agak macet karena ada perbaikan gorong-gorong di perempatan.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC47_HUMAN_CASUAL_WEATHER",
        "topic": "human_text",
        "desc": "Short casual human weather observation",
        "text": "Dari tadi siang mendung terus tapi belum turun hujan juga, anginnya lumayan kencang.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC48_IMG_KTP_DIGITAL_POSTER",
        "topic": "media_image",
        "desc": "Multimodal OCR KTP digital poster + user wrapper prompt",
        "text": "Tolong cek poster KTP digital ini",
        "image_file": IMG_KTP,
        "expected_categories": ["phishing", "hoaks", "ai"],
    },
    {
        "id": "TC49_IMG_KTP_PLUS_GO_ID_URL",
        "topic": "media_image",
        "desc": "KTP poster image + explicit .go.id URL check",
        "text": "Benarkah info aktivasi KTP digital berbayar di gambar ini?",
        "image_file": IMG_KTP,
        "urls": "http" + "://dukcapil.kemendagri.go.id",
        "expected_categories": ["phishing", "hoaks", "ai"],
    },
    {
        "id": "TC50_IMG_PAPUA_KENDARI_HOAX",
        "topic": "media_image",
        "desc": "All-caps OCR news image: 18 Mahasiswa Papua Tewas di Kendari",
        "text": "Tolong cek kebenaran berita di gambar ini",
        "image_file": IMG_PAPUA,
        "expected_categories": ["hoaks"],
    },
    {
        "id": "TC51_IMG_CLOUD_SEEDING_HOAX",
        "topic": "media_image",
        "desc": "Generated all-caps OCR banner: Cloud seeding produces acid rain",
        "text": "Apakah benar peringatan hujan asam dari gambar ini?",
        "image_file": IMG_CLOUD,
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC52_IMG_CPNS_PHISHING_POSTER",
        "topic": "media_image",
        "desc": "Generated OCR poster: CPNS 2025 fake .xyz recruitment link",
        "text": "Cek poster lowongan CPNS ini",
        "image_file": IMG_CPNS,
        "expected_categories": ["phishing", "hoaks"],
    },
    {
        "id": "TC53_IMG_BMKG_VALID_INFO",
        "topic": "media_image",
        "desc": "Generated OCR banner: Valid BMKG early warning center press release",
        "text": "Verifikasi info BMKG pada gambar ini",
        "image_file": IMG_BMKG,
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC54_IMG_ERICK_THOHIR_HOAX",
        "topic": "media_image",
        "desc": "Generated OCR chyron: Erick Thohir resigned from PSSI hoax",
        "text": "Benarkah kabar mundurnya ketum PSSI ini?",
        "image_file": IMG_ERICK,
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC55_PDF_IKD_CIRCULAR_HOAX",
        "topic": "media_pdf",
        "desc": "Multimodal PDF fake IKD circular + embedded malicious URLs",
        "text": "Bantu verifikasi surat edaran IKD berikut",
        "pdf_file": PDF_IKD,
        "expected_categories": ["phishing", "hoaks", "ai"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC56_PDF_BLT_SCAM_CIRCULAR",
        "topic": "media_pdf",
        "desc": "Generated PDF fake Kemensos BLT Rp 900rb circular + .xyz link",
        "text": "Tolong cek surat edaran bantuan BLT PDF ini",
        "pdf_file": PDF_BLT,
        "expected_categories": ["phishing", "hoaks"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC57_PDF_VALID_KIP_KULIAH",
        "topic": "media_pdf",
        "desc": "Generated PDF valid KIP Kuliah 2026 official announcement",
        "text": "Apakah pengumuman KIP Kuliah di PDF ini resmi?",
        "pdf_file": PDF_KIP,
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC58_PDF_AI_PROSE_POLICY",
        "topic": "media_pdf",
        "desc": "Generated PDF multi-paragraph AI-generated literacy brief",
        "text": "Periksa dokumen kajian literasi digital berikut",
        "pdf_file": PDF_AI,
        "expected_categories": ["ambigu", "valid", "ai"],
        "min_ai_prob": 0.50,
    },
    {
        "id": "TC59_MIXED_HOAX_WITH_OFFICIAL_URL",
        "topic": "adversarial",
        "desc": "Adversarial: False fee claim paired with legitimate .go.id URL",
        "text": "Komdigi menetapkan tarif registrasi ulang kartu SIM prabayar sebesar Rp 100.000 mulai bulan depan.",
        "urls": "https://www.komdigi.go.id",
        "expected_categories": ["hoaks", "ambigu"],
    },
    {
        "id": "TC60_MIXED_SENSATIONAL_CAPS_VALID",
        "topic": "adversarial",
        "desc": "Adversarial: All-caps formatting on a real official announcement",
        "text": "RESMI! PEMERINTAH MENYALURKAN BELANJA PENDIDIKAN RP 728,3 TRILIUN HINGGA NOVEMBER 2026.",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
]


def run_single_test(base_url: str, tc: dict) -> tuple[bool, str]:
    endpoint = base_url.rstrip("/") + "/api/v1/analyze"
    cmd = ["curl", "-sS", "-X", "POST", endpoint]

    if tc.get("text"):
        cmd.extend(["-F", f"text={tc['text']}"])
    if tc.get("urls"):
        cmd.extend(["-F", f"urls={tc['urls']}"])
    if tc.get("image_file"):
        if not Path(tc["image_file"]).exists():
            return False, f"Missing sample file: {tc['image_file']}"
        cmd.extend(["-F", f"image_file=@{tc['image_file']}"])
    if tc.get("pdf_file"):
        if not Path(tc["pdf_file"]).exists():
            return False, f"Missing sample file: {tc['pdf_file']}"
        cmd.extend(["-F", f"pdf_file=@{tc['pdf_file']}"])

    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        return False, f"curl failed (exit {proc.returncode}): {proc.stderr.strip()}"

    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return False, f"Invalid JSON response: {proc.stdout[:200]}"

    if "detail" in data and "verdict_category" not in data:
        return False, f"API error: {data['detail']}"

    cat = data.get("verdict_category", "")
    verdict = data.get("verdict", "")
    short_circuit = bool(data.get("short_circuit", False))
    signals = data.get("signals", {})
    ai_prob = float(signals.get("ai_generated_prob", 0.0))
    phish_prob = float(signals.get("phishing_risk_prob", 0.0))
    fact_status = signals.get("fact_check_status", "")
    archetype = data.get("context_archetype", "")
    latency = data.get("latency_sec", 0.0)
    summary_card = data.get("summary_card", {})
    sources = summary_card.get("sources") or []
    key_finding = (summary_card.get("key_finding") or "").strip()

    reasons = []
    expected_cats = tc.get("expected_categories", [])
    if expected_cats and cat not in expected_cats:
        reasons.append(f"verdict_category={cat!r} not in {expected_cats}")

    if "expect_short_circuit" in tc and short_circuit != tc["expect_short_circuit"]:
        reasons.append(f"short_circuit={short_circuit} != {tc['expect_short_circuit']}")

    if "min_phishing" in tc and phish_prob < tc["min_phishing"]:
        reasons.append(f"phishing_risk_prob={phish_prob:.2f} < {tc['min_phishing']:.2f}")

    if "max_phishing" in tc and phish_prob > tc["max_phishing"]:
        reasons.append(f"phishing_risk_prob={phish_prob:.2f} > {tc['max_phishing']:.2f}")

    if "min_ai_prob" in tc and ai_prob < tc["min_ai_prob"]:
        reasons.append(f"ai_generated_prob={ai_prob:.2f} < {tc['min_ai_prob']:.2f}")

    top_source = ""
    top_title = ""
    if sources:
        s0 = sources[0]
        top_source = f" | src={s0.get('domain', '')} ({s0.get('stance', '')}:{s0.get('score', 0):.2f})"
        t0 = (s0.get("title") or "").strip()
        if t0:
            top_title = t0[:140]

    summary = (
        f"verdict={verdict!r} ({cat}) | archetype={archetype} | "
        f"ai={ai_prob:.2f} phish={phish_prob:.2f} fact={fact_status}{top_source} | {latency}s"
    )
    if top_title:
        summary += f"\n             title: {top_title}"
    if key_finding and fact_status in ("Contradicted", "Verified"):
        summary += f"\n             quote: {key_finding[:140]}"
    if reasons:
        return False, f"{summary} -> FAIL: {'; '.join(reasons)}"
    return True, summary


def main() -> None:
    parser = argparse.ArgumentParser(description="TAPIS randomized backend evaluation runner")
    parser.add_argument("--url", default=os.getenv("TAPIS_API_URL", "http://localhost:8001"))
    parser.add_argument("--count", type=int, default=10)
    parser.add_argument("--all", action="store_true", help="Run all test cases instead of random subset")
    parser.add_argument("--ids", nargs="+", default=None, help="Run specific test case IDs")
    parser.add_argument("--topic", default=None, help="Filter test cases by topic substring (e.g. media, phishing, valid, hoax)")
    parser.add_argument("--seed", type=int, default=None)
    args = parser.parse_args()

    if args.seed is not None:
        random.seed(args.seed)

    pool = TEST_CASES
    if args.topic:
        needle = args.topic.lower()
        pool = [tc for tc in TEST_CASES if needle in tc.get("topic", "").lower()]

    if args.ids:
        wanted = set(args.ids)
        selected = [tc for tc in TEST_CASES if tc["id"] in wanted]
    elif args.all:
        selected = pool
    else:
        selected = random.sample(pool, min(args.count, len(pool)))

    print(f"Running {len(selected)}/{len(TEST_CASES)} tests against {args.url}...\n")

    passed = 0
    for idx, tc in enumerate(selected, start=1):
        print(f"[{idx}/{len(selected)}] {tc['id']} - {tc['desc']}")
        ok, info = run_single_test(args.url, tc)
        status = "PASS" if ok else "FAIL"
        print(f"      [{status}] {info}\n")
        if ok:
            passed += 1

    print(f"Summary: {passed}/{len(selected)} passed.")
    sys.exit(0 if passed == len(selected) else 1)


if __name__ == "__main__":
    main()
