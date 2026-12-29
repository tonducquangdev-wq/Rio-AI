# Rio AI — Your little AI companion

Robot AI đồng hành song ngữ, trò chuyện vui và luyện giao tiếp tiếng Anh cho người mới bắt đầu. Hai sản phẩm có hệ phiên bản độc lập trong cùng repository.

| Sản phẩm | Phiên bản hiện tại | Đường dẫn |
| --- | --- | --- |
| Rio AI PWA | 6.1.2 | [Ứng dụng cá nhân](https://rio-ai.pages.dev/) |
| Rio AI SDK | 7.4.0 | [SDK nhúng website](https://rio-ai.pages.dev/sdk/demo.html) |

Rio là một ứng dụng web/PWA chạy trên iPhone 15 và Windows 11, không cần bo mạch ESP32 hay cài Python. Mục tiêu là trải nghiệm giống một robot nhỏ đang sống trên màn hình, chứ không phải một trang chat chi chít nút bấm.

## 🔗 Địa chỉ đang triển khai

| Môi trường | Địa chỉ |
| --- | --- |
| Production (Cloudflare Pages) | [Mở Rio AI](https://rio-ai.pages.dev/) |
| SDK demo | [Thử Rio nổi](https://rio-ai.pages.dev/sdk/demo.html) |
| API hội thoại dùng chung | [Trạng thái API](https://rio-ai.pages.dev/api/rio-chat) |
| SDK script | [rio.js](https://rio-ai.pages.dev/sdk/rio.js) |
| Hosting cũ (ChatGPT Sites, giữ lại) | [Rio AI cũ](https://rio-ai.kh-ng-gian-l-9204.chatgpt.site) |
| Local development | [http://localhost:5173](http://localhost:5173) (sau khi chạy `npm start`) |
| Repository mã nguồn | [tonducquangdev-wq/Rio-AI](https://github.com/tonducquangdev-wq/Rio-AI) |

**Cloudflare Pages là địa chỉ production chính** của Rio AI, truy cập công khai qua HTTPS và không yêu cầu đăng nhập ChatGPT. Dự án frontend được kết nối với repository GitHub, nhánh `main`, để tự động triển khai khi có commit mới. Chờ deployment thành công và tải lại ứng dụng để nhận bản mới. Trang ChatGPT Sites cũ vẫn được giữ nguyên; dữ liệu trên hai địa chỉ được lưu riêng theo origin và không tự chuyển sang nhau. SDK dùng Pages Functions và Workers AI binding, không cần khóa API phía người dùng. Ứng dụng PWA độc lập vẫn dùng khóa Gemini cá nhân trong phiên. SDK cũng hỗ trợ endpoint riêng của website. Không đưa khóa vào mã nguồn công khai hoặc frontend.

## Quản lý hai hệ phiên bản độc lập

Nguồn thông tin phiên bản của dự án là [versions.json](versions.json): `pwa.version`, `pwa.cacheRevision` và `sdk.version`. Package npm ở gốc là workspace private, không đại diện phiên bản của sản phẩm nào. Chạy `npm run versions` để xem cả hai phiên bản.

| Phạm vi | Rio PWA | Rio SDK |
| --- | --- | --- |
| Mã nguồn | `dist/` (trừ `sdk/` và cấu hình dùng chung) | `dist/sdk/`, `functions/api/rio-chat.js`, `examples/` |
| Phiên bản hiển thị | `dist/index.html` (title và version-note) | `dist/sdk/rio.js` (VERSION và banner), `dist/sdk/demo.html` (title và nhãn demo) |
| Cache | `pwa.cacheRevision` (hiện tại 613), `index.html`, `manifest.json`, `sw.js` | URL ổn định `/sdk/rio.js`, revalidation bằng `dist/_headers` |
| Kiểm thử riêng | `npm run test:pwa` | `npm run test:sdk` |

### Quy trình phát hành PWA

1. Chỉ chỉnh mã PWA, giữ nguyên SDK và backend SDK nếu không liên quan.
2. Tăng `pwa.version` trong `versions.json` theo phiên bản mới (ví dụ 6.2.0). Đồng bộ title và version-note ở `dist/index.html`, bảng phiên bản và lịch sử PWA trong README.
3. Khi phát hành tài nguyên PWA mới, tăng `pwa.cacheRevision` (số nguyên tăng dần, hiện tại 613, không bắt buộc trùng phiên bản SemVer). Đồng bộ tất cả query `?v=` trong HTML, manifest, danh sách tài nguyên và tên cache `rio-static-...` trong service worker. Không đổi key lưu dữ liệu học trừ khi có migration.
4. Chạy `npm run test:pwa`, sau đó `npm test`. Giữ `sdk.version` nguyên. Commit với tên rõ ràng như `Rio PWA 6.2.0: ...`.

### Quy trình phát hành SDK

1. Chỉ chỉnh SDK và backend liên quan, giữ nguyên PWA, service worker và cache revision PWA.
2. Tăng `sdk.version` trong `versions.json` (ví dụ 7.3.0), đồng bộ VERSION/banner của `dist/sdk/rio.js`, title/nhãn demo và bảng phiên bản, lịch sử SDK trong README.
3. Giữ URL nhúng ổn định, hợp đồng API tương thích và cache revalidation. Nếu cần nâng cấp API không tương thích, phát hành đường dẫn major mới. Phiên bản API backend trong GET health độc lập với phiên bản SDK frontend, không cần đổi nếu backend không đổi.
4. Chạy `npm run test:sdk`, sau đó `npm test`. Giữ `pwa.version` và `pwa.cacheRevision` nguyên. Commit với tên rõ ràng như `Rio SDK 7.3.0: ...`.

Cả hai quy trình push lên `main` (không force push); Cloudflare Pages deploy chung một snapshot. Đây là tách phiên bản và phạm vi phát triển, không phải hai repository/deployment riêng. Kiểm tra cả hai URL production khi thay đổi cấu hình chung và không tăng phiên bản sản phẩm không liên quan. Lần tổ chức lại này không tăng phiên bản và không thay đổi file runtime production.

## Rio AI SDK — Chạm mặt để nói chuyện

Rio nổi trên website, chớp mắt, kéo thả bằng chuột/cảm ứng, tán gẫu song ngữ bằng chữ và âm thanh. SDK độc lập, dùng Shadow DOM để giảm xung đột CSS, không cần iframe ứng dụng đầy đủ, không sửa PWA cũ. Tự di chuyển nhẹ tùy chọn (mặc định tắt). Vị trí lưu theo origin; hội thoại lưu trong bộ nhớ phiên, tối đa 24 tin gần nhất được SDK giữ, server giới hạn thêm theo độ dài.

### Nhúng nhanh (AI thật, không cần API key)

Đặt đoạn mã sau ở cuối thẻ body:

```html
<script src="https://rio-ai.pages.dev/sdk/rio.js"></script>
<script>
  Rio.init({ position: "bottom-right", language: "auto", voice: true, voiceFirst: true });
</script>
```

Thử tại [demo SDK](https://rio-ai.pages.dev/sdk/demo.html). Mặc định Rio gửi tin nhắn tới API dùng chung `https://rio-ai.pages.dev/api/rio-chat` (không gửi cookie, không cần đăng nhập). Backend dùng Google Gemma 4 trên Cloudflare Workers AI, hỗ trợ tán gẫu, đố vui và hỏi đáp. `Rio.init({demo:true})` bật chế độ mẫu cục bộ khi không có mạng/không muốn sử dụng quota. Local `npm start` chỉ phục vụ static, demo mặc định vẫn gọi API production; chọn demo:true để thử không gọi AI.

### Tự cập nhật SDK trên mọi website (từ 7.2.1)

- Luôn nhúng URL ổn định `https://rio-ai.pages.dev/sdk/rio.js` trực tiếp từ Cloudflare. Không thêm số phiên bản, không tải file về bundle của web và không cần sửa đoạn nhúng khi Rio phát hành bản mới tương thích. Tham số như `?v=720` không thực sự khóa phiên bản; ví dụ nhúng dùng URL không tham số.
- `dist/_headers` áp dụng `Cache-Control: public, no-cache, max-age=0, must-revalidate` riêng cho `/sdk/*`. Trình duyệt phải xác thực lại trước khi tái sử dụng file; Cloudflare Pages hỗ trợ ETag/304 để không tải lại toàn bộ JS khi nội dung chưa đổi. Không triển khai Worker, polling hay API AI bổ sung chỉ cho cập nhật. [Tài liệu Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/).
- Sau khi GitHub main được Cloudflare deploy thành công, tải lại trang web nhúng (hoặc mở trang mới có tải script) để nhận bản mới. Phiên đang mở không tự thay JS giữa cuộc trò chuyện; SPA chuyển route không tải lại SDK nếu widget vẫn tồn tại. Không ép reload hay làm gián đoạn phiên. Không bảo đảm cập nhật tức thì khi mất mạng, còn deployment cũ, browser giữ trang trong bộ nhớ hoặc web chủ có proxy/cache riêng.
- Nếu web chủ có PWA/service worker (ví dụ Workbox), loại URL SDK khỏi precache/cache-first/runtime cache, cho request đi thẳng qua HTTP cache/network; xóa riêng entry SDK cũ nếu đã lưu. SDK không cài service worker; PWA độc lập của Rio cũng không lưu SDK vào Cache Storage. Không dùng cache rule TTL dài, stale-while-revalidate hoặc immutable cho URL ổn định.
- Giữ `Rio.init(options)` và các phương thức công khai tương thích khi phát hành bản mới trên URL này. Nếu buộc phải đổi API không tương thích, tạo đường dẫn major mới và hướng dẫn nâng cấp riêng. Nếu web chủ cố định nội dung bằng SRI hash, tự host hoặc pin theo commit, phải cập nhật thủ công (không tắt các biện pháp bảo mật của web một cách tự động).
- Kiểm tra live bằng `curl -I https://rio-ai.pages.dev/sdk/rio.js` (xem Cache-Control và ETag), và phiên bản thực tế bằng `Rio.version` trong DevTools của web nhúng. Để thử conditional GET, gửi ETag hiện tại qua `If-None-Match`; phản hồi 304 là bình thường khi file chưa đổi.

### Whisper và giọng nữ AI (SDK 7.4.0, tính năng tùy chọn)

Bật trực tiếp trên trang `/sdk/demo.html`, PWA Rio, hoặc kiểm tra tại `/sdk/whisper.html`. Mặc định các trang vẫn nhận diện bằng Web Speech API. Người dùng phải tự bật trước khi mở micro. Bộ nhận diện tạo bản WAV mono 16 kHz tối đa 12 giây, nhận diện khi ngừng nói, gửi qua HTTPS cùng origin đến `/api/rio-transcribe`, không ghi âm nền hoặc lưu file/nhật ký nội dung. Whisper tự xác định ngôn ngữ ở chế độ auto; chọn VI/EN sẽ giữ ngôn ngữ. Hỗ trợ chuyển ngôn ngữ giữa các lượt, chất lượng trộn hai ngôn ngữ trong một câu cần thử thực tế. Khi hết hạn mức, mất mạng hoặc model lỗi, yêu cầu người dùng nói lại bằng Web Speech; không tự gửi lại bản ghi.

**API chỉ bật khi đã xác nhận Workers Free.** Production dùng cờ không phải bí mật `RIO_WHISPER_FREE_VERIFIED=1` trong cấu hình production của `wrangler.toml` (đã xác nhận gói Free ngày 29/12/2026); preview giữ cấu hình riêng. Tắt cờ trước khi đổi sang gói có tính phí. HTTP GET báo configured mà không gọi AI. Đường dẫn chỉ phục vụ origin Pages của Rio; POST giới hạn WAV chuẩn, tối đa 12 giây, 4 lượt/phút và 25 lượt/ngày/IP, 120 lượt/ngày/location (best effort). Free quota của Workers AI vẫn là giới hạn thật, không dùng API key phía client. Khi hết quota trả 429, không nâng cấp gói. Cloudflare công bố model zero-data-retention: [Whisper](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/). Website khác cần tích hợp chủ động như dưới đây, không tự đổi. Trang beta có nghe thử giọng VI/EN độc lập với micro; ưu tiên giọng Enhanced/Premium/Natural nếu thiết bị có, mặc định tốc độ 1 và pitch 1, tùy chỉnh tốc độ. Giọng hệ thống vẫn là mặc định. Có thêm thử nghiệm **giọng nữ Kokoro-Vietnamese Lite**: người dùng chủ động bật, tải từ điển SEA-G2P (60 MB), model (9.2 MB) và ONNX Runtime WASM (14.2 MB) lần đầu, kiểm SHA-256 và cache chỉ tài sản công khai; văn bản tổng hợp và audio tạo tại trình duyệt, không gửi đến nhà cung cấp TTS. CPU WASM một luồng; iPhone thực tế cần kiểm thử. Mặc định không tự tải model khi mở trang. Các website đã nhúng SDK không thay đổi chế độ giọng nói tự động. Nguồn: [Kokoro-Vietnamese-Lite](https://huggingface.co/loanhviet/Kokoro-Vietnamese-Lite) Apache-2.0, frontend [loanhviet](https://github.com/loanhviet/kokoro-vietnamese-distill), SEA-G2P Apache-2.0 và ONNX Runtime Web MIT. License/NOTICE tại `dist/sdk/kokoro/vendor`.

#### Tích hợp vào website riêng (SDK opt-in)
- Chỉ cần script ổn định `rio.js` nếu không cần tính năng mới. Nếu cần giọng nữ AI, tự host thư mục `dist/sdk/kokoro/` nguyên cấu trúc trong origin của website (worker module phải cùng origin); nạp `kokoro/voice.js`, tạo `const voice = new RioKokoroVoice(statusCallback)` và truyền `localSpeech: voice, naturalSpeech: true` cho `Rio.init`. Gọi `voice.prepare()` trong thao tác bấm nút rõ ràng, sau khi báo dung lượng lần đầu (~86 MB); `voice.dispose()` khi rời trang. Không gọi prepare trên startup. `rio.previewSpeech(text,'vi-VN')` chỉ phát mẫu, không mở mic. `rio.stopVoice()` trước khi tắt hoặc đổi bộ đọc.
- Nếu cần Whisper, self-host `whisper-recognizer.js` và triển khai endpoint cùng origin `/api/rio-transcribe` theo hợp đồng WAV + guard của server Rio; không cài CORS wildcard hoặc bỏ rate limit. Sau khi người dùng đồng ý truyền audio, gọi `rio.setWhisperEnabled(true)`; tắt bằng `false`. Cả hai chỉ đổi engine trong phiên, không tự mở micro. Có thể dùng `onTranscript` để hiện engine và ngôn ngữ được nhận diện. SDK chính không tự gửi âm thanh từ website khác đến Rio Pages. Các tích hợp pin SDK cần nâng cấp riêng.
- Khi lựa chọn giọng AI gặp lỗi trên thiết bị, cho người dùng quay về giọng hệ thống và đọc caption; tránh tự động phát lại một câu đang nói dở.

### Nhận giọng và đổi ngôn ngữ (SDK 7.3.1)

Mở chat và chọn **Tiếng Việt** hoặc **English US** trước khi đổi ngôn ngữ. Ở chế độ tự động, Rio thử ngôn ngữ còn lại một lần khi trình duyệt báo không nghe rõ; bạn cần nói lại câu đó. SDK không nhận hai ngôn ngữ đồng thời trong một câu. Website có thể bật nút đổi nhanh cạnh mặt Rio với `Rio.init({ quickLanguageSwitch: true })`; mặc định bố cục nhúng không thêm nút nổi mới. Giọng phát có sẵn tùy máy; **Nghe lại** không bật lại tính năng đọc tự động. Bản PWA độc lập không thay đổi.

### Rio AI Agent (SDK 7.3)

Agent là khả năng **opt-in của website**, không tự quét DOM, không thực thi JavaScript do AI tạo, không tự click nút, điều hướng URL tùy ý hoặc truy cập dữ liệu riêng tư. Khai báo danh sách chức năng công khai do web chủ sở hữu. Website đã nhúng 7.2.1 nhận SDK 7.3 tự động và vẫn trò chuyện như cũ; cần bổ sung adapter một lần để Rio thao tác chức năng thực tế.

| Level | Quyền |
| --- | --- |
| 1 | Chỉ gọi một action đọc trạng thái (kind read) mỗi lượt; context công khai do host cung cấp |
| 2 | Một action đọc/điều khiển mỗi lượt |
| 3 | Tối đa 3 action tuần tự trong một lượt, kiểm tra cả kế hoạch, dừng khi lỗi hoặc bị hủy |

Ví dụ tích hợp bộ đếm hiện có của website (thay `timer` bằng API/state thật của web):

```html
<script src="https://rio-ai.pages.dev/sdk/rio.js"></script>
<script>
  Rio.init({
    voice: true, voiceFirst: true, language: "auto",
    agent: {
      level: 3,
      actions: [
        {
          id: "timer.status",
          kind: "read",
          description: "Read remaining countdown seconds / xem thời gian còn lại",
          run: (_, { language }) => ({
            ok: true,
            message: language === "en-US"
              ? timer.remainingSeconds() + " seconds left."
              : "Còn " + timer.remainingSeconds() + " giây."
          })
        },
        {
          id: "timer.start",
          kind: "safe",
          description: "Start countdown for N minutes / bật bộ đếm giờ",
          parameters: { minutes: { type: "integer", min: 1, max: 120 } },
          run: async ({ minutes }, { signal, language }) => {
            // Use the host's real API; return success only after it succeeds.
            if (signal.aborted) return { ok: false, message: "Đã hủy." };
            await timer.start(minutes);
            return {
              ok: true,
              message: language === "en-US"
                ? "Timer started for " + minutes + " minutes."
                : "Mình đã bật bộ đếm " + minutes + " phút."
            };
          }
        }
      ]
    }
  });
</script>
```

[Demo hoạt động](https://rio-ai.pages.dev/sdk/demo.html) và [adapter mẫu](dist/sdk/demo-agent.js) có bộ đếm thực, đọc trạng thái, bắt đầu/dừng và cuộn đến khu vực bộ đếm. Thử yêu cầu “Dừng bộ đếm rồi bật lại 1 phút”. Voice và text dùng chung cơ chế.

- Mỗi action có ID duy nhất, description công khai song ngữ tùy chọn, label hiển thị, kind và hàm `run(args, {signal, language})` do web chủ viết. Tối đa 12 action, 6 tham số/action, ID chữ thường có dấu chấm/gạch, kiểu integer/number (min/max bắt buộc), boolean, string (maxLength 1–160, enum tùy chọn); mọi tham số khai báo đều bắt buộc. Không truyền hàm, code, selector hoặc kết quả trực tiếp đến AI ngoài descriptor.
- `kind: "read"` chỉ đọc dữ liệu không nhạy cảm; `"safe"` chỉ dành cho thao tác cục bộ, ít rủi ro, dễ đảo ngược như timer/scroll/theme. Mặc định là `"confirm"`: hộp xác nhận trình duyệt hiển thị label và tham số trước khi chạy, từ chối hoặc không khả dụng thì hủy cả kế hoạch. Không đăng ký thao tác nguy hiểm/nhạy cảm như thanh toán, mật khẩu, gửi dữ liệu cá nhân, thay quyền hoặc xóa vĩnh viễn nếu chưa có luồng xác thực và xác nhận riêng của host. Host phải tự kiểm tra quyền, dữ liệu và chống trùng lặp; xác nhận SDK không thay thế kiểm soát backend. Chỉ dùng ID/args từ allowlist, không đưa chúng vào eval/innerHTML hoặc dùng cho URL tùy ý.
- Handler trả `{ok: true, message: "..."}` sau khi thực sự thành công, hoặc `{ok: false, message: "..."}` khi lỗi. SDK bỏ lời tuyên bố thành công của model nếu có action, đọc kết quả thực của handler, dừng bước tiếp theo khi lỗi. AbortSignal ngăn bước tiếp theo và lời đáp cũ; handler phải tôn trọng signal, không thể tự hoàn tác thao tác đã xảy ra. Giới hạn toàn lượt 25 giây. Không lưu hoặc gửi kết quả handler riêng biệt lên server; câu trả lời hiện trong lịch sử hội thoại và có thể đi kèm lượt AI sau.
- Backend dùng chung hỗ trợ protocol 1: POST thêm `agent: {level, actions: [{id, kind, description, parameters}]}`, trả `{reply, actions: [{id, args}]}`; chat thường nhận actions rỗng, JSON lỗi bị từ chối. Backend kiểm tra schema; SDK kiểm tra lại đầy đủ trước khi gọi handler. Nếu custom endpoint/reply callback muốn hỗ trợ agent, implement hợp đồng này; string hoặc {reply} cũ vẫn hoạt động. Agent không hoạt động ở chế độ mẫu/khóa Gemini cá nhân trực tiếp.
- Cấp 3 là kế hoạch tuần tự tối đa ba bước, không có vòng lặp hay lập kế hoạch lại dựa trên kết quả bước trước. AI có thể hiểu sai mệnh lệnh; chỉ đăng ký hành động an toàn, kiểm tra quyền ở host và hỏi lại nếu chưa rõ. Website cung cấp chức năng nào thì Rio mới thao tác được chức năng đó; không mở rộng quyền tự động theo bản cập nhật SDK.
- Không thêm lượt gọi AI thứ hai để xác nhận kết quả; vẫn dùng Workers AI và quota chung hiện tại. Agent response giới hạn 550 token (chat cũ 320). Không cam kết miễn phí vô hạn.

### Hội thoại Voice First (mặc định)

- Chạm mặt Rio một lần để bắt đầu nghe giọng nói, không mở khung chat và không cần nhấn micro riêng. Lần đầu trình duyệt có thể hỏi quyền micro; phải cấp quyền mới nói chuyện được. Trên iPhone/iPad, Rio phát lời chào rất ngắn từ thao tác chạm để kích hoạt âm thanh, sau đó mở micro.
- Rio nhận dạng câu nói, gửi bản chép lời đến AI, đọc câu trả lời, rồi tự mở lượt nghe kế tiếp. Mắt và phụ đề nhỏ báo trạng thái; không chuyển động tự do trong phiên đang hoạt động.
- Chạm lại mặt Rio để dừng ngay cả khi đang nhận dạng, đang chờ AI hoặc đang đọc. Khi đang nghe có thể nói "Dừng lại" hoặc "Stop Rio". Escape khi widget có focus cũng dừng. Kéo thả không bật micro.
- Nút bàn phím nhỏ cạnh khuôn mặt mở chat văn bản, lịch sử và cài đặt ngôn ngữ. Đóng chat, ẩn widget hoặc rời/ẩn trang kết thúc phiên micro. Nếu micro bị từ chối, thiết bị thiếu nhận dạng/giọng đọc hoặc phát tiếng thất bại, Rio mở khung chat dự phòng. Khi không nghe thấy lời nói, thử nghe lại tối đa hai lượt rồi nghỉ; chạm mặt để bắt đầu lại.
- `voiceFirst: true` là mặc định của SDK 7.2, `voiceFirst: false` giữ thao tác mở chat như 7.1; `voice: false` chỉ dùng văn bản. Luôn gọi khởi tạo sau khi body tải; `rio.startVoice()` chỉ gọi từ thao tác trực tiếp của người dùng, `rio.stopVoice()` dừng.
- Giọng nói sử dụng Web Speech API của trình duyệt; SDK không ghi âm nền, không bật micro khi tải trang và không lắng nghe lúc đang đọc để tránh tự nhận dạng tiếng Rio. Chưa hỗ trợ Gemini Live hoặc ngắt bằng giọng trong lúc robot nói. Có thể chọn ngôn ngữ nhận dạng ở chat; auto dựa trên ngôn ngữ gần nhất. Trên Safari/iOS hỗ trợ có thể khác tùy thiết bị và quyền, không đảm bảo tự nghe liên tục sau khi khóa màn hình.

### Backend dùng chung và ưu tiên miễn phí

- `functions/api/rio-chat.js` tiếp nhận POST JSON, gọi Workers AI binding `AI` (không cần API key), trả `{reply, source}`. GET chỉ báo cấu hình binding. CORS chỉ cho origin HTTPS hoặc localhost, không gửi credentials.
- `wrangler.toml` khai báo project `rio-ai`, Pages output `dist`, Workers AI binding. `dist/_routes.json` chỉ bật Functions cho API; static không chạy qua Function. Git integration deploy cùng frontend. Nếu binding thiếu, vào Cloudflare Pages → Settings → Bindings → Workers AI, tên AI, rồi redeploy.
- Model mặc định `@cf/google/gemma-4-26b-a4b-it`. Giới hạn 1000 ký tự câu hỏi, context public 1600 ký tự, lịch sử gần nhất tối đa 4200 ký tự, 320 token output, tắt thinking để ưu tiên hội thoại ngắn. Không lưu hội thoại trên server.
- Có rate limit gần đúng bằng Cache API tại từng Cloudflare location: 5 yêu cầu/phút/IP, 40/ngày/IP, 140/ngày/location. Cache có thể bị evict và không atomic, không phải quota toàn cầu hay bảo vệ bot tuyệt đối. IP được băm theo ngày; chỉ ghi counter, không ghi tin nhắn. Nếu cache lỗi API từ chối thay vì bỏ qua giới hạn.
- [Workers AI Free](https://developers.cloudflare.com/workers-ai/platform/pricing/) có 10.000 Neurons/ngày dùng chung toàn tài khoản, reset 00:00 UTC; khi hết quota Free, dịch vụ từ chối. Không nâng cấp Workers Paid hay bật billing nếu chỉ muốn miễn phí. Nếu tài khoản đã có gói Paid, kiểm tra giới hạn và billing trước khi mở endpoint cho công chúng. Nếu có lưu lượng lớn nên bổ sung WAF/Turnstile, xác thực và quota toàn cục. Không cam kết miễn phí vô hạn.
- Không tự thu thập dữ liệu website; chỉ gửi context công khai do chủ web cấu hình. Nội dung do AI tạo có thể sai; không gửi dữ liệu nhạy cảm. Voice vẫn dùng Web Speech API của thiết bị.

### Dùng backend riêng (tùy chọn)

Nếu muốn có quota/nhà cung cấp riêng thay vì API dùng chung, chủ website cấu hình API cùng origin. Khách vẫn không cần nhập API key. Ví dụ:

```html
<script src="https://rio-ai.pages.dev/sdk/rio.js"></script>
<script>
  Rio.init({
    endpoint: "/api/rio-chat",
    language: "auto",
    context: () => "Thông tin công khai đã kiểm duyệt của website",
    voice: true,
    autonomous: false
  });
</script>
```

Endpoint nhận POST JSON `{message, history, language, context}` và trả JSON `{reply: "Câu trả lời"}`. `history` gồm các mục `{role: "user" | "assistant", text: "..."}` (bao gồm câu hỏi mới nhất). Context tùy chọn chỉ lấy từ dữ liệu công khai do chủ website cung cấp, tối đa 3500 ký tự; Rio không tự quét DOM, tài khoản hay biểu mẫu. Backend phải tự kiểm tra xác thực/quyền, hạn mức, kích thước request, và giữ system prompt độc lập với nội dung người dùng. Tuyệt đối không gửi mật khẩu, token, dữ liệu thanh toán hoặc thông tin riêng tư không cần thiết. Thông báo việc gửi tin nhắn tới nhà cung cấp AI cho khách.

Mẫu backend tham khảo ở [examples/rio-worker.mjs](examples/rio-worker.mjs) và [examples/wrangler.example.toml](examples/wrangler.example.toml). Không được deploy tự động cùng Pages. Dùng Wrangler >= 4.36, chọn model Gemini mà dự án có quyền truy cập, đặt route cùng origin với website, thiết lập `RIO_ORIGIN`, `GEMINI_MODEL`, binding rate limit `RIO_LIMIT` và secret `GEMINI_API_KEY` trên Worker. Rate limit ví dụ theo IP và gần đúng theo từng vùng, không thay thế xác thực, chống bot và giới hạn tổng quota/budget. Cần bổ sung các biện pháp đó trước khi mở cho khách công khai. Không bật billing nếu muốn chỉ dùng hạn mức miễn phí. Các website dùng hosting khác có thể viết endpoint tương đương. SDK cũng chấp nhận callback `reply: async ({message, history, language, context, signal}) => string` nếu website đã có lớp backend riêng.

### Thử khóa cá nhân (chỉ trên trang tin cậy)

`Rio.init({personalKey:true})` cho phép người dùng nhập khóa riêng trong Cài đặt; đây là tùy chọn cũ, không bật mặc định ở 7.2. Khóa chỉ ở bộ nhớ phiên nhưng script của trang chủ có thể quan sát nó; không dùng khóa chung của chủ website ở trình duyệt. Không có khóa mặc định. Kết nối Gemini từ trình duyệt có thể không được model/quyền/CORS hỗ trợ. Có thể chỉ định `model` nếu cần.

### Tùy chọn và giới hạn

- `position`: bottom-right (mặc định), bottom-left. `draggable`: true/false. `autonomous`: true/false (tự di chuyển nhẹ lúc nghỉ). `language`: auto, vi-VN, en-US. `voice`: true/false. `voiceFirst`: true/false (mặc định true).
- `const rio = Rio.init(opts)`; sau đó gọi `rio.open()`, `rio.close()`, `rio.hide()`, `rio.show()`, `rio.destroy()`, `rio.startVoice()`, `rio.stopVoice()`. Init lại khi cần thay cấu hình sau destroy. Chỉ một widget mỗi trang; đặt script trong layout chung. Nếu SPA không tháo widget thì giữ trạng thái khi chuyển trang; reload trang sẽ mất hội thoại.
- Voice dùng Web Speech API, tự đọc phản hồi (có thể tắt) và tự nghe tiếp sau khi nói nếu phiên micro đang bật. Chạm mặt Rio để cấp quyền và nói; chạm lại, đóng Rio, bấm Dừng hoặc ẩn trang sẽ đóng phiên. Nhận dạng tự động dựa vào ngôn ngữ gần nhất; chọn tiếng Việt/English US trước khi nói nếu cần. Chất lượng phụ thuộc trình duyệt/thiết bị, đặc biệt Safari iOS. Chưa có Gemini Live trong SDK; chưa hỗ trợ ngắt bằng giọng khi Rio nói (dùng Dừng).
- CSP của website phải cho phép tải script và connect-src tới https://rio-ai.pages.dev, và stylesheet trong Shadow DOM (có thể truyền `styleNonce`); kiểm tra các chính sách khác của website. Có thể pin bản SDK theo commit hoặc tự host file để kiểm soát cập nhật, nhưng sẽ không tự nhận bản mới.
- SDK không cài service worker, không tự bật micro, không thu thập dữ liệu khi chưa tương tác, không tự đăng nhập/tác động nội dung website ngoài các action được website chủ động cấp phép. Nếu dùng voice, dịch vụ nhận dạng giọng nói của trình duyệt có thể xử lý âm thanh.
- SDK frontend không có phụ thuộc npm. Chạy `npm test` cho test logic, Worker và vòng lặp voice mô phỏng. Kiểm thử trình duyệt tùy chọn: cài Playwright (`npm install --no-save --package-lock=false playwright`, `npx playwright install chromium`) rồi chạy `node scripts/test-sdk-browser.cjs`. Các test sử dụng AI mô phỏng; backend production dùng AI binding Cloudflare. Gói miễn phí tùy hạn mức Cloudflare/Google.

## Có gì mới ở 6.1.1

- Bỏ hẳn khối **Giọng nói** khỏi Cài đặt; giữ công tắc **Dịch tiếng Việt** trong Trò chuyện và **Chờ “Hey Rio”** trong Hội thoại rảnh tay.
- Chế độ Tiêu chuẩn tự chọn giọng thiết bị theo ngôn ngữ, tốc độ mặc định **1.10×**. Rio tự đọc khi trả lời hoặc chuyển câu luyện tập; không tự phát khi mở ứng dụng hay thay đổi cài đặt. Lệnh nói chậm và nút nghe mẫu từ vựng vẫn hoạt động.
- Giữ chế độ Gemini Live và lựa chọn giọng Live như trước. Dữ liệu học hiện có được giữ nguyên; chỉ bỏ các tùy chỉnh giọng thiết bị cũ.
- Đồng bộ icon Rio mới ở màn hình chính iPhone (180×180) và PWA (192×192, 512×512); cập nhật phiên bản tài nguyên để tránh dùng bộ nhớ đệm cũ.

## Có gì mới ở 6.1

- Hai mắt luôn thẳng hàng, đồng bộ kích thước, chớp mắt và biểu cảm; bỏ hàng chấm phía dưới, giữ tùy chọn màu mắt.
- Rio xưng mình và gọi bạn trong lời chào và hướng dẫn AI.
- Tiêu chuẩn gửi tối đa 24 tin nhắn gần nhất tới Gemini, ưu tiên chủ đề mới nhất và giữ đúng tên, mối quan hệ, ngữ cảnh; hướng dẫn dịch tiếng Việt tự nhiên.
- Tiêu chuẩn hiển thị lời đã nhận dạng trên màn hình Robot, gom các phần nhận dạng cuối và hỏi lại nếu trình duyệt báo độ tin cậy thấp. Điểm tin cậy bằng 0 hoặc không có được xem là chưa có dữ liệu.
- Live tiếp tục xử lý âm thanh trực tiếp, với hướng dẫn hội thoại mới tránh trộn chủ đề; không thay đổi giọng AI hoặc yêu cầu thêm API.

Các thay đổi ngữ cảnh và bản dịch giúp giảm lỗi, nhưng không đảm bảo Gemini trả lời chính xác mọi lần. Kiểm thử mô phỏng không đo chất lượng hội thoại hay nhận diện trên iPhone thật.

## Gemini Live

Trong Quản lý → Trò chuyện, chọn Live và giọng Puck (mặc định), Leda hoặc Zephyr. Kết nối khóa Gemini của dự án Free Tier rồi chạm mặt Rio. Âm thanh micro truyền trực tiếp qua WebSocket tới Google, kể cả lúc Rio nói. Có thể ngắt lời bằng giọng, hoặc chạm Dừng. Không có ghi âm nền khi khóa máy. Live là tính năng thử nghiệm: quota, quyền model, Safari và chất lượng giọng tùy thiết bị; nếu lỗi hãy chọn Tiêu chuẩn. Không bật thanh toán nếu chỉ muốn miễn phí. Đây là ứng dụng tự cung cấp khóa: khóa dài hạn không lưu trên máy chủ hay trong mã nguồn, nhưng có thể thấy qua công cụ mạng của trình duyệt. Không chia sẻ khóa hoặc ảnh chụp màn hình công cụ mạng.

## Tính năng chính

- Màn hình robot toàn phần, biểu cảm hoạt hình, hai tab **Robot** và **Quản lý**.
- Tán gẫu bằng tiếng Việt hoặc tiếng Anh Mỹ; chuyển ngôn ngữ bằng giọng nói.
- Chế độ gia sư tiếng Anh A1–A2, B1 và B2; gợi ý câu tự nhiên, từ vựng và sổ lỗi có lịch ôn.
- Bật micro một lần bằng cách chạm mặt Rio; tự nhận dạng câu, trả lời bằng âm thanh và nghe tiếp.
- Tùy chọn đánh thức bằng **Hey Rio**, chủ động bắt chuyện, giới hạn thời lượng phiên và giữ màn hình sáng (khi được hỗ trợ).
- Tự chọn giọng đọc của thiết bị theo tiếng Anh Mỹ hoặc tiếng Việt; đọc ở tốc độ mặc định 1.10×, nghe mẫu từ vựng, đọc chậm bằng lệnh và nghe lại khi phát âm thất bại.
- PWA hỗ trợ cài lên màn hình chính, bố cục mobile/desktop, vùng an toàn cho Dynamic Island và thanh Home.
- Chế độ mẫu không cần API; kết nối Gemini để có hội thoại AI tự nhiên.

## 1. Chuẩn bị môi trường Windows 11

Tải và cài:

- [Git](https://git-scm.com/download/win) — để clone repository.
- [Node.js](https://nodejs.org/) phiên bản LTS, từ 20 trở lên — gồm sẵn npm.
- [Visual Studio Code](https://code.visualstudio.com/) (không bắt buộc) — để sửa mã nguồn.

Mở PowerShell hoặc Windows Terminal, kiểm tra:

```powershell
git --version
node --version
npm --version
```

## 2. Tải và chạy dự án

```powershell
git clone https://github.com/tonducquangdev-wq/Rio-AI.git
cd Rio-AI
npm start
```

Mở **http://localhost:5173** bằng Chrome hoặc Edge. Cho phép micro khi chạm khuôn mặt Rio. Nếu trình duyệt thiếu nhận dạng giọng nói, thử Chrome hoặc Safari trên iPhone. Chế độ Tiêu chuẩn dùng giọng của hệ điều hành; Gemini Live dùng giọng AI qua mạng.

Dự án sử dụng HTML, CSS và JavaScript thuần. **Không cần `npm install`**, không cần bundler. SDK gọi Pages Function production; máy chủ Node.js chỉ phục vụ thư mục `dist/` tại localhost.

Nếu cổng 5173 đang bận:

```powershell
$env:PORT = "8080"
npm start
```

Sau đó mở http://localhost:8080. Bấm **Ctrl+C** để dừng máy chủ.

> Không mở trực tiếp `dist/index.html` bằng `file://`; service worker và các chức năng giọng nói cần môi trường được trình duyệt hỗ trợ, thông thường là HTTPS hoặc localhost.

## 3. Bật AI Gemini (tùy chọn)

1. Vào [Google AI Studio](https://aistudio.google.com/api-keys), đăng nhập và tạo API key thuộc dự án của chính bạn.
2. Nếu ưu tiên miễn phí, kiểm tra dự án ở Free Tier, hạn mức và model hỗ trợ trên [trang giá Gemini API](https://ai.google.dev/gemini-api/docs/pricing). Không liên kết phương thức thanh toán nếu không muốn phát sinh chi phí.
3. Trong Rio, mở **Quản lý → Cài đặt → Kết nối Gemini**.
4. Dán key, đọc thông tin về xử lý dữ liệu, đánh dấu đồng ý và bấm **Kết nối & kiểm tra**.
5. Về tab Robot, chạm mặt Rio để trò chuyện.

Chế độ Tiêu chuẩn sử dụng model `gemini-3.5-flash-lite` trong `dist/free.js`; chế độ Live dùng `gemini-4-live` trong `dist/live.js`. Khả năng truy cập model, hạn mức và giá do Google quản lý; kiểm tra nếu kết nối thất bại. Không cam kết quota miễn phí không giới hạn.

Key chỉ nằm trong bộ nhớ của phiên đang mở, không lưu trong mã nguồn, localStorage hay README. Không chia sẻ key trên GitHub, trong ảnh chụp hoặc chat. Chế độ Tiêu chuẩn gửi bản chép lời và ngữ cảnh hội thoại đến Google; Live gửi âm thanh micro trực tiếp trong phiên đã bật. Trình duyệt/hệ điều hành có thể dùng dịch vụ nhận dạng giọng nói riêng.

## 4. Cài Rio trên iPhone

1. Mở [Rio AI trên Cloudflare Pages](https://rio-ai.pages.dev/) trong **Safari**.
2. Bấm Chia sẻ → **Thêm vào màn hình chính**.
3. Bật **Mở dưới dạng ứng dụng web** nếu có, sau đó bấm Thêm.
4. Mở biểu tượng **Rio**. Chạm vào khuôn mặt để bắt đầu, cấp phép micro nếu trình duyệt hỏi.

Nếu đã cài PWA từ ChatGPT Sites, hãy mở URL Cloudflare Pages và thêm biểu tượng mới. Dữ liệu lưu theo origin/trình duyệt; URL Cloudflare không tự lấy tiến độ, từ vựng, cài đặt hay hội thoại ở URL cũ. Có thể giữ biểu tượng cũ để truy cập dữ liệu cũ; đừng xóa dữ liệu trang nếu còn cần chúng.

Nếu không nghe được âm thanh: kiểm tra âm lượng và Bluetooth, rồi chạm mặt Rio để thử lại. Nếu thiết bị thiếu giọng đọc, kiểm tra trong Cài đặt iPhone → Trợ năng → Nội dung được đọc → Giọng đọc. Khi phát câu trả lời thất bại, Rio hiển thị câu trả lời và nút **Nghe lại** mà không gửi thêm yêu cầu Gemini. Không cần điều chỉnh giọng đọc trong Rio.

## 5. Lệnh thoại

| Lệnh | Hành động |
| --- | --- |
| Hey Rio | Đánh thức khi chế độ chờ lời gọi được bật |
| Stop Rio / Dừng lại | Dừng phiên và tắt micro |
| Nói tiếng Anh / English please | Đổi sang tiếng Anh Mỹ (tán gẫu) |
| Nói tiếng Việt / Vietnamese please | Đổi sang tiếng Việt (tán gẫu) |
| Say that again / Nói lại | Nhắc lại câu vừa nói |
| Speak slowly / Nói chậm hơn | Đọc chậm câu trước |
| Give me a hint | Xin gợi ý |
| Review my mistakes / Ôn lỗi | Ôn câu từng sửa |

Bảng lệnh trên áp dụng cho chế độ Tiêu chuẩn. Trong Tiêu chuẩn, chạm mặt Rio để ngắt lời; micro tạm đóng khi phát âm thanh. Trong Live, micro vẫn mở khi Rio nói, hỗ trợ ngắt lời bằng giọng nói và lệnh Dừng lại/Stop Rio; chạm nút Dừng để kết thúc phiên. Các lệnh Tiêu chuẩn khác không được bảo đảm hoạt động trong Live.

## 6. Cấu trúc dự án

```text
Rio-AI/
├── README.md
├── package.json           # Workspace tooling, không có version sản phẩm
├── versions.json          # Phiên bản PWA và SDK độc lập
├── scripts/
│   ├── serve.mjs          # Máy chủ local thuần Node.js
│   ├── versions.mjs       # Xem phiên bản từng sản phẩm
│   └── test.mjs           # Kiểm thử riêng hoặc toàn bộ
├── dist/                  # Toàn bộ mã nguồn web tĩnh, không cần build
│   ├── index.html         # Robot và giao diện quản lý
│   ├── style.css          # Responsive, biểu cảm, safe area
│   ├── app.js             # Bài học, từ vựng, tiến độ và cài đặt
│   ├── free.js            # Hội thoại mẫu và Gemini
│   ├── live.js            # Gemini Live, luồng PCM, ngắt lời và phiên micro
│   ├── handsfree.js       # Nhận dạng giọng nói và quản lý phiên
│   ├── voice.js           # TTS, WebKit/iOS, xử lý lỗi phát tiếng
│   ├── memory.js          # Sổ lỗi và lịch ôn
│   ├── robot-ui.js        # Khuôn mặt, hoạt ảnh, tab
│   ├── manifest.json      # PWA
│   ├── pwa.js             # Cài đặt và cập nhật PWA
│   ├── sw.js              # Lưu tài nguyên tĩnh, không lưu API
│   ├── *.png              # Icon, hình nền
│   ├── sdk/               # SDK độc lập, demo nhúng, adapter timer
│   ├── _headers           # Chính sách cache SDK
│   └── _routes.json       # Định tuyến Functions
├── functions/api/rio-chat.js # Backend dùng chung của SDK
├── examples/              # Mẫu endpoint riêng SDK
└── tests/
    ├── rio53-test.cjs      # Hội thoại, iOS mô phỏng, migration
    ├── rio53-pwa-test.cjs  # Service worker và bộ nhớ đệm
    ├── rio60-live-test.cjs # WebSocket và âm thanh Live mô phỏng
    ├── rio-sdk-*.cjs      # SDK, voice-first và cache
    ├── rio-agent-*         # Agent client và backend
    ├── rio-shared-test.mjs # Backend SDK mô phỏng
    └── rio-version-test.cjs # Kiểm tra phiên bản từng sản phẩm
```

## 7. Kiểm thử

```powershell
npm run versions
npm run test:pwa
npm run test:sdk
npm test
```

Hai lệnh test riêng chỉ chạy nhóm sản phẩm tương ứng, bao gồm kiểm tra nhất quán phiên bản. Luôn chạy toàn bộ `npm test` trước khi push, nhất là thay đổi cấu hình chung.

Bộ test dùng đối tượng mô phỏng nhận dạng giọng nói, TTS và API; không gọi Gemini thật, không cần API key. Bao gồm chuyển ngôn ngữ, lệnh Hey Rio, ngắt bằng thao tác chạm, lỗi giọng đọc iOS, dữ liệu local và PWA. Bộ test Live kiểm tra khởi tạo phiên, PCM 16 kHz, truyền micro khi đang phát, ngắt lời, bản chép lời, ngữ cảnh và dọn tài nguyên khi ẩn trang. Bản 6.1 bổ sung kiểm thử hỏi lại khi độ tin cậy thấp mà không gọi Gemini, ghép nhiều phần nhận dạng, đối xứng mắt và loại bỏ hàng chấm. Bản 6.1.1 kiểm tra việc bỏ khối Giọng nói, tự chọn giọng song ngữ, tốc độ mặc định, giữ công tắc dịch, tự đọc đúng lúc, loại bỏ tùy chỉnh cũ mà vẫn giữ dữ liệu học, và kích thước icon iPhone/PWA. Kiểm thử mô phỏng không thay thế kiểm tra âm thanh trên iPhone thật.

## 8. Tự triển khai

Rio dùng frontend tĩnh và Pages Function cho SDK; không cần bundler. Cấu hình triển khai chính trên Cloudflare Pages:

| Thiết lập | Giá trị |
| --- | --- |
| Repository | `tonducquangdev-wq/Rio-AI` |
| Production branch | `main` |
| Framework preset | None |
| Build command | Để trống |
| Build output directory | `dist` |
| Root directory | Gốc repository |
| Environment variables | Không cần; binding Workers AI tên AI khai báo trong wrangler.toml |
| Production URL | https://rio-ai.pages.dev/ |

Trong Cloudflare Dashboard → Workers & Pages, chọn dự án Pages đã kết nối GitHub. Mỗi lần push lên `main`, theo dõi mục Deployments đến khi thành công rồi mở URL production. Có thể dùng gói miễn phí của Pages trong phạm vi hạn mức dịch vụ. Không nhúng Gemini API key vào hosting, mã nguồn hoặc README.

Có thể dùng dịch vụ hosting tĩnh khác hỗ trợ HTTPS, xuất bản nội dung thư mục `dist` thay vì toàn bộ repository. Đường dẫn tài nguyên và PWA dùng relative URLs. Cấu hình của trang ChatGPT Sites cũ không nằm trong repo công khai.

## 9. Giới hạn hiện tại

- Cần thao tác chạm đầu tiên để cấp quyền micro và kích hoạt âm thanh. Chất lượng và khả năng tự mở lại nhận dạng giọng nói phụ thuộc trình duyệt/thiết bị.
- Chưa có native widget, Live Activity hoặc tích hợp trực tiếp Dynamic Island/màn hình khóa. PWA dừng phiên khi khóa màn hình hoặc rời trang.
- Service worker chỉ lưu tài nguyên giao diện, không lưu HTML riêng tư hoặc nội dung API; cần mạng để mở trang production và dùng Gemini.
- Dữ liệu học, cài đặt và hội thoại lưu trên trình duyệt, chưa đồng bộ giữa các thiết bị. Xóa dữ liệu trang sẽ xóa tiến độ.

## Lịch sử phiên bản

### Rio SDK

- **7.4.0 SDK** — Whisper và giọng nữ AI tùy chọn; SDK demo hỗ trợ bật/tắt và agent như cũ.
- **7.3.2 SDK (beta)** — Whisper thử nghiệm theo từng câu trên trang riêng, opt-in, có giới hạn và nhận diện cũ dự phòng. PWA không đổi.
- **7.3.1 SDK** — Mở mic ngay khi chạm, chọn giọng theo thiết bị, nghe lại không tự bật đọc trả lời, đổi VI/EN trong phần chat và thử lại một lần khi nhận giọng không rõ. PWA không đổi.
- **7.3.0 SDK** — Agent ba cấp độ, capability allowlist, schema tham số, xác nhận, kế hoạch tối đa ba bước, phản hồi kết quả thật, demo timer và test. PWA không đổi.
- **7.2.1 SDK** — Chính sách revalidation cho URL SDK ổn định, demo không query phiên bản, tài liệu tích hợp và kiểm thử cache; giữ nguyên chức năng 7.2.0.
- **7.2.0 SDK** — Chạm mặt để bật/tắt voice-first, tự nghe lại, phụ đề nhỏ, chat văn bản dự phòng, kiểm thử hủy phiên và lỗi TTS/micro. Backend dùng chung 7.1 giữ nguyên.
- **7.1.0 SDK** — Workers AI backend dùng chung, khách không cần API key; CORS, giới hạn prompt, quota guard và kiểm thử API.
- **7.0.0 SDK** — Rio nổi, nhúng bằng script, kéo thả, tán gẫu song ngữ mẫu hoặc endpoint AI, tùy chọn voice và mẫu backend độc lập. PWA 6.1.1 vẫn giữ nguyên.

### Rio PWA

- **6.1.2** — Tùy chọn Whisper và giọng nữ AI Kokoro, dữ liệu cá nhân và chức năng hiện tại giữ nguyên. Cache revision 613.
- **6.1.1** — Bỏ khối Giọng nói, tự chọn giọng và tốc độ, giữ chức năng dịch/Hey Rio, đồng bộ icon iPhone mới.
- **6.1** — Mắt đối xứng, bỏ hàng chấm, cách xưng hô mình/bạn, tăng ngữ cảnh và cải thiện hướng dẫn dịch, hỏi lại khi âm thanh nhận dạng chưa rõ, kiểm thử mới.
- **6.0** — Gemini Live thử nghiệm, âm thanh hai chiều, nhận diện song ngữ, giọng Puck/Leda/Zephyr, ngắt lời, ngữ cảnh hội thoại và kiểm thử Live.
- **5.3** — Đổi tên thành Rio AI: giao diện, lệnh gọi, AI persona, PWA, tài nguyên và địa chỉ production. Thêm README, máy chủ local và bộ lệnh kiểm thử.
- **5.2** — Kích hoạt giọng đọc iOS, chọn giọng song ngữ, nghe lại khi lỗi và service worker PWA.
- **5.1** — Trò chuyện song ngữ tự nhiên hơn, tách tán gẫu khỏi gia sư, sổ lỗi và giao diện quản lý gọn.

---

Rio AI · Your little AI companion.

