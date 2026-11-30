const http = require("http");

function testPost() {
  console.log("Testing POST /api/settings/persistent-menu...");
  const payload = JSON.stringify({
    call_to_actions: [
      {
        type: "web_url",
        title: "Inbox Automation DM",
        url: "https://inbox-automation-dm.pages.dev/"
      }
    ]
  });

  const options = {
    hostname: "localhost",
    port: 3000,
    path: "/api/settings/persistent-menu?userId=IxftF7tE1Ocj5Dua8CB0CIZfGJG2",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(payload)
    }
  };

  const req = http.request(options, (res) => {
    console.log("POST Response Status:", res.statusCode);
    let data = "";
    res.on("data", (chunk) => { data += chunk; });
    res.on("end", () => {
      console.log("POST Response Data:", data);
    });
  });

  req.on("error", (err) => {
    console.error("POST Request failed:", err.message);
  });

  req.write(payload);
  req.end();
}

testPost();
