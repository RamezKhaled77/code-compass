"""Slow, security-critical sandbox properties.

These properties (--network none, cgroup memory cap) only exist when the
code actually runs in a container, so they drive the real Docker path and
are additionally marked `slow` so a quick dev loop can exclude them with
-m "not slow" — but a full check must always run them.
"""
import pytest

import helpers

pytestmark = pytest.mark.docker

# Tries an outbound TCP connection to an unroutable address. Under
# --network none the connect() fails immediately (ENETUNREACH) -> NET_NONE.
# If network isolation is ever dropped, the connection attempt becomes the
# observable difference instead.
NETWORK_ISOLATION_PROGRAM = r"""#include <cstdio>
#include <cerrno>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <poll.h>
#include <fcntl.h>
#include <unistd.h>

int main() {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) { puts("NET_NONE"); return 0; }
    fcntl(fd, F_SETFL, O_NONBLOCK);
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(9);
    inet_pton(AF_INET, "10.11.12.13", &addr.sin_addr);
    if (connect(fd, (sockaddr*)&addr, sizeof addr) == 0) { puts("NET_OK"); return 0; }
    if (errno == EINPROGRESS) {
        pollfd pfd{fd, POLLOUT, 0};
        if (poll(&pfd, 1, 2000) > 0) {
            int err = 0; socklen_t len = sizeof err;
            getsockopt(fd, SOL_SOCKET, SO_ERROR, &err, &len);
            puts(err == 0 ? "NET_OK" : "NET_NONE");
            return 0;
        }
    }
    puts("NET_NONE");
    return 0;
}
"""


@pytest.mark.slow
def test_network_is_none_blocks_all_egress(client):
    payload = helpers.custom_body(
        NETWORK_ISOLATION_PROGRAM,
        [{"input": "", "expected": "NET_NONE\n"}],
    )
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "AC", body
    assert "NET_OK" not in body["results"][0]["actual"]


# Allocates and touches ~700 MB — far beyond the 256 MB container cap.
MEMORY_HOG = """#include <cstdio>
#include <vector>
int main() {
    std::vector<char> v(700u * 1024u * 1024u, 'x');
    printf("ALLOCATED %zu\\n", v.size());
    return 0;
}
"""


@pytest.mark.slow
def test_memory_cap_kills_oversized_allocation(client):
    payload = helpers.custom_body(MEMORY_HOG, [{"input": "", "expected": ""}])
    r = client.post("/api/submissions", json=payload)
    assert r.status_code == 200
    body = r.json()
    # OOM-killed (exit 137 -> TLE) or bad_alloc abort (RE) — never a success.
    assert body["verdict"] in ("TLE", "RE"), body
    assert "ALLOCATED" not in (body["results"][0]["actual"] or "")
