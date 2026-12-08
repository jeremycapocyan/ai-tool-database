export default {
  fetch(request: Request) {
    return new Response(request.method === "HEAD" ? null : "This site is offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  },
};
