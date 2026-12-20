"""Real sanitizer endpoint coverage (requires the runner Docker image)."""
import pytest

CASES = [
    ("vector-out-of-range", "#include <vector>\nint main(){std::vector<int> v(2); return v[3];}"),
    ("vector-out-of-range", "#include <vector>\nint main(){std::vector<int> v(2); v[3]=1;}"),
    ("index-out-of-bounds", "int main(){int a[2]={}; a[3]=1;}"),
    ("heap-buffer-overflow", "int main(){int *p=new int[2]; p[2]=1; delete[] p;}"),
    ("heap-use-after-free", "int main(){int *p=new int(1); delete p; return *p;}"),
    ("signed-integer-overflow", "#include <climits>\nint main(){volatile int x=INT_MAX; return x+1;}"),
    ("division-by-zero", "int main(){volatile int z=0; return 3/z;}"),
    ("null-pointer", "int main(){int *p=nullptr; return *p;}"),
    ("stack-overflow", "void f(){f();} int main(){f();}"),
]


@pytest.mark.docker
@pytest.mark.parametrize("kind,code", CASES)
def test_real_sanitizer_finding(client, kind, code):
    response = client.post("/api/diagnose", json={"code": code, "input": ""})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["compiled"] is True
    assert body["finding"]["kind"] == kind, body
    assert "/work/" not in body["finding"]["excerpt"]
    assert "/usr/" not in body["finding"]["excerpt"]


@pytest.mark.docker
def test_clean_diagnostic_has_no_finding(client):
    body = client.post("/api/diagnose", json={"code": "int main(){return 0;}"}).json()
    assert body["compiled"] and body["ran"] and body["finding"] is None


@pytest.mark.docker
def test_diagnostic_timeout_and_compile_error(client):
    timeout = client.post("/api/diagnose", json={"code": "int main(){for(;;){}}"}).json()
    assert timeout["timed_out"] and timeout["finding"] is None
    compile_error = client.post("/api/diagnose", json={"code": "int main(){ nope }"}).json()
    assert not compile_error["compiled"] and compile_error["compiler_output"] and compile_error["finding"] is None


@pytest.mark.docker
def test_stdout_looking_like_sanitizer_is_not_parsed(client):
    code = '#include <iostream>\nint main(){std::cout << "AddressSanitizer: heap-buffer-overflow";}'
    body = client.post("/api/diagnose", json={"code": code}).json()
    assert body["finding"] is None
