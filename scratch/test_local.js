const http = require("http");

function testGet() {
  console.log("Testing GET /api/settings/persistent-menu...");
  http.get("http://localhost:3000/api/settings/persistent-menu?userId=IxftF7tE1Ocj5Dua8CB0CIZfGJG2", (res) => {
    console.log("GET Response Status:", res.statusCode);
    let data = "";
    res.on("data", (chunk) => { data += chunk; });
    res.on("end", () => {
      console.log("GET Response Data:", data);
    });
  }).on("error", (err) => {
    console.error("GET Request failed:", err.message);
  });
}

testGet();
