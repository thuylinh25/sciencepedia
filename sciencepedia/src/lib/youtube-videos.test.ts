import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LONG_VIDEOS_PLAYLIST_ID, parseYoutubeFeed } from "./youtube-videos";

const FEED = `<?xml version="1.0"?><feed><title>Sciencepedia</title>
<entry><yt:videoId>KTb0-k3xFvk</yt:videoId><title>Thuốc đích tiêu diệt ung thư thế nào</title></entry>
<entry><yt:videoId>9UrOI4Hx2kk</yt:videoId><title>Hoá trị &amp; xạ trị</title></entry>
<entry><title>Thiếu mã video</title></entry>
</feed>`;

describe("parseYoutubeFeed", () => {
  it("lấy mã, tiêu đề, link trang xem và ảnh bìa", () => {
    const videos = parseYoutubeFeed(FEED);
    assert.equal(videos.length, 2);
    assert.equal(videos[0].title, "Thuốc đích tiêu diệt ung thư thế nào");
    assert.equal(videos[1].title, "Hoá trị & xạ trị");
    assert.equal(videos[1].url, "https://www.youtube.com/watch?v=9UrOI4Hx2kk");
    assert.equal(
      videos[1].thumbnail,
      "https://i.ytimg.com/vi/9UrOI4Hx2kk/sddefault.jpg",
    );
  });

  it("đọc danh sách chỉ có video dài, không phải feed chung lẫn Shorts", () => {
    assert.match(LONG_VIDEOS_PLAYLIST_ID, /^UULF[\w-]{22}$/);
  });

  it("feed rỗng trả danh sách rỗng để tầng trên dùng dự phòng", () => {
    assert.deepEqual(parseYoutubeFeed("<feed></feed>"), []);
  });
});
