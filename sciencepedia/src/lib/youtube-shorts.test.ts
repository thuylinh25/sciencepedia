import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseYoutubeFeed } from "./youtube-shorts";

const FEED = `<?xml version="1.0"?><feed><title>Sciencepedia</title>
<entry><yt:videoId>KTb0-k3xFvk</yt:videoId><title>Thuốc đích tiêu diệt ung thư thế nào</title></entry>
<entry><yt:videoId>9UrOI4Hx2kk</yt:videoId><title>Xạ trị là gì? #Shorts</title></entry>
<entry><title>Thiếu mã video</title></entry>
</feed>`;

describe("parseYoutubeFeed", () => {
  it("lấy mã, tiêu đề bỏ #Shorts, link và ảnh bìa", () => {
    const shorts = parseYoutubeFeed(FEED);
    assert.equal(shorts.length, 2);
    assert.equal(shorts[0].title, "Thuốc đích tiêu diệt ung thư thế nào");
    assert.equal(shorts[1].title, "Xạ trị là gì?");
    assert.equal(shorts[1].url, "https://www.youtube.com/shorts/9UrOI4Hx2kk");
    assert.equal(
      shorts[1].thumbnail,
      "https://i.ytimg.com/vi/9UrOI4Hx2kk/hqdefault.jpg",
    );
  });

  it("feed rỗng trả danh sách rỗng để tầng trên dùng dự phòng", () => {
    assert.deepEqual(parseYoutubeFeed("<feed></feed>"), []);
  });
});
