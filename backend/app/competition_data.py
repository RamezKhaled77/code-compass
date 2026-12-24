"""Thirty competition questions: 10 easy, 10 medium, 10 hard."""

COMPETITION_QUESTIONS = [
    {
        "id": "easy-01",
        "level": "easy",
        "position": 1,
        "title": "Sum of Two Numbers",
        "kind": "complete",
        "statement": "Complete the line marked TODO. Read two integers a and b from stdin and print their sum followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b;\n"
            "    cin >> a >> b;\n"
            "    // TODO: print a + b\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b;\n"
            "    cin >> a >> b;\n"
            "    cout << a + b << endl;\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Print a + b with cout, followed by endl to produce the required newline.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "2 3\n", "expected": "5\n", "hidden": False},
            {"input": "-10 4\n", "expected": "-6\n", "hidden": False},
            {"input": "1000000 2000000\n", "expected": "3000000\n", "hidden": True},
            {"input": "0 0\n", "expected": "0\n", "hidden": True},
        ],
    },
    {
        "id": "easy-02",
        "level": "easy",
        "position": 2,
        "title": "Even or Odd",
        "kind": "complete",
        "statement": "Complete the TODO. Read one integer n from stdin and print exactly Even if n is even or Odd if n is odd, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long n;\n"
            "    cin >> n;\n"
            "    // TODO: print Even or Odd\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long n;\n"
            "    cin >> n;\n"
            "    cout << (n % 2 == 0 ? \"Even\" : \"Odd\") << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "An integer is even exactly when its remainder after division by 2 is zero. This test also works for negative integers.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "8\n", "expected": "Even\n", "hidden": False},
            {"input": "7\n", "expected": "Odd\n", "hidden": False},
            {"input": "-4\n", "expected": "Even\n", "hidden": True},
            {"input": "-3\n", "expected": "Odd\n", "hidden": True},
        ],
    },
    {
        "id": "easy-03",
        "level": "easy",
        "position": 3,
        "title": "Maximum of Three",
        "kind": "fix",
        "statement": "Fix the wrong comparison. Read three integers a, b, and c from stdin and print their maximum followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b, c;\n"
            "    cin >> a >> b >> c;\n"
            "    int largest = a;\n"
            "    if (b > largest) largest = b;\n"
            "    if (c < largest) largest = c;  // BUG: wrong comparison\n"
            "    cout << largest << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b, c;\n"
            "    cin >> a >> b >> c;\n"
            "    int largest = a;\n"
            "    if (b > largest) largest = b;\n"
            "    if (c > largest) largest = c;\n"
            "    cout << largest << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The third value should replace largest only when it is greater than largest. Using < can discard the current maximum or miss a larger c.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "3 5 4\n", "expected": "5\n", "hidden": False},
            {"input": "2 9 7\n", "expected": "9\n", "hidden": False},
            {"input": "1 2 8\n", "expected": "8\n", "hidden": True},
            {"input": "10 4 6\n", "expected": "10\n", "hidden": True},
        ],
    },
    {
        "id": "easy-04",
        "level": "easy",
        "position": 4,
        "title": "Sum from 1 to N",
        "kind": "fix",
        "statement": "Fix the off-by-one loop bound. Read a positive integer n from stdin and print the sum 1 + 2 + ... + n followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    long long sum = 0;\n"
            "    for (int i = 1; i < n; ++i) {  // BUG: excludes n\n"
            "        sum += i;\n"
            "    }\n"
            "    cout << sum << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    long long sum = 0;\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        sum += i;\n"
            "    }\n"
            "    cout << sum << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The loop must include n, so its continuation condition is i <= n. Using i < n adds only the values from 1 through n - 1.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "5\n", "expected": "15\n", "hidden": False},
            {"input": "1\n", "expected": "1\n", "hidden": False},
            {"input": "10\n", "expected": "55\n", "hidden": True},
            {"input": "100\n", "expected": "5050\n", "hidden": True},
        ],
    },
    {
        "id": "easy-05",
        "level": "easy",
        "position": 5,
        "title": "Reverse a String",
        "kind": "complete",
        "statement": "Complete the TODO. Read one non-empty string s containing no whitespace and print its characters in reverse order followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    string reversed = s;\n"
            "    // TODO: reverse the characters in reversed\n"
            "    cout << reversed << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    string reversed = s;\n"
            "    reverse(reversed.begin(), reversed.end());\n"
            "    cout << reversed << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The reverse algorithm swaps characters from the two ends toward the middle. Applying it to a copy preserves the original string.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "hello\n", "expected": "olleh\n", "hidden": False},
            {"input": "a\n", "expected": "a\n", "hidden": False},
            {"input": "abcde\n", "expected": "edcba\n", "hidden": True},
            {"input": "AbC123\n", "expected": "321CbA\n", "hidden": True},
        ],
    },
    {
        "id": "easy-06",
        "level": "easy",
        "position": 6,
        "title": "Count Vowels",
        "kind": "complete",
        "statement": "Complete the TODO inside the loop. Read one non-empty lowercase string s and print the number of characters that are a, e, i, o, or u, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    int count = 0;\n"
            "    for (char c : s) {\n"
            "        // TODO: increment count when c is a vowel\n"
            "    }\n"
            "    cout << count << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    int count = 0;\n"
            "    for (char c : s) {\n"
            "        if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') {\n"
            "            ++count;\n"
            "        }\n"
            "    }\n"
            "    cout << count << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Inspect each character once and increment the counter when it equals one of the five vowels. All other characters leave the counter unchanged.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "education\n", "expected": "5\n", "hidden": False},
            {"input": "rhythm\n", "expected": "0\n", "hidden": False},
            {"input": "aeiou\n", "expected": "5\n", "hidden": True},
            {"input": "programming\n", "expected": "3\n", "hidden": True},
        ],
    },
    {
        "id": "easy-07",
        "level": "easy",
        "position": 7,
        "title": "Factorial",
        "kind": "fix",
        "statement": "Fix the accumulator initialization. Read an integer n with 0 <= n <= 10 and print n factorial followed by a newline; 0 factorial is 1.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    long long result = 0;  // BUG: multiplication needs identity 1\n"
            "    for (int i = 2; i <= n; ++i) {\n"
            "        result *= i;\n"
            "    }\n"
            "    cout << result << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    long long result = 1;\n"
            "    for (int i = 2; i <= n; ++i) {\n"
            "        result *= i;\n"
            "    }\n"
            "    cout << result << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "One is the multiplicative identity, so the accumulator must start at 1. Starting at 0 keeps every product at 0, including the empty product for 0!.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "5\n", "expected": "120\n", "hidden": False},
            {"input": "0\n", "expected": "1\n", "hidden": False},
            {"input": "1\n", "expected": "1\n", "hidden": True},
            {"input": "10\n", "expected": "3628800\n", "hidden": True},
        ],
    },
    {
        "id": "easy-08",
        "level": "easy",
        "position": 8,
        "title": "Absolute Difference",
        "kind": "complete",
        "statement": "Complete the TODO assignment. Read two integers a and b and print the non-negative value |a - b| followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long a, b;\n"
            "    cin >> a >> b;\n"
            "    long long difference = 0;\n"
            "    // TODO: set difference to the absolute value of a - b\n"
            "    cout << difference << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long a, b;\n"
            "    cin >> a >> b;\n"
            "    long long difference = abs(a - b);\n"
            "    cout << difference << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Subtracting and applying abs gives the distance between the values regardless of their order. The result is zero when the values are equal.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "3 10\n", "expected": "7\n", "hidden": False},
            {"input": "-5 -2\n", "expected": "3\n", "hidden": False},
            {"input": "100 -100\n", "expected": "200\n", "hidden": True},
            {"input": "42 42\n", "expected": "0\n", "hidden": True},
        ],
    },
    {
        "id": "easy-09",
        "level": "easy",
        "position": 9,
        "title": "Swap Two Numbers",
        "kind": "complete",
        "statement": "Complete the TODO by swapping the values. Read two integers a and b and print b followed by a, separated by one space and ending with a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b;\n"
            "    cin >> a >> b;\n"
            "    // TODO: exchange the values of a and b\n"
            "    cout << a << \" \" << b << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int a, b;\n"
            "    cin >> a >> b;\n"
            "    swap(a, b);\n"
            "    cout << a << \" \" << b << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "After swap(a, b), a holds the original b and b holds the original a. Printing a and b then produces the required reversed order.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "2 9\n", "expected": "9 2\n", "hidden": False},
            {"input": "-1 5\n", "expected": "5 -1\n", "hidden": False},
            {"input": "7 7\n", "expected": "7 7\n", "hidden": True},
            {"input": "1000000 -1000000\n", "expected": "-1000000 1000000\n", "hidden": True},
        ],
    },
    {
        "id": "easy-10",
        "level": "easy",
        "position": 10,
        "title": "Average of an Array",
        "kind": "fix",
        "statement": "Fix the integer division. Read n followed by n integers, then print their arithmetic mean with exactly two digits after the decimal point and a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    int sum = 0;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        sum += x;\n"
            "    }\n"
            "    double average = sum / n;  // BUG: integer division happens first\n"
            "    cout << fixed << setprecision(2) << average << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    int sum = 0;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        sum += x;\n"
            "    }\n"
            "    double average = static_cast<double>(sum) / n;\n"
            "    cout << fixed << setprecision(2) << average << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Both sum and n are integers, so sum / n discards the fraction before assignment to double. Casting one operand to double performs floating-point division instead.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "4\n1 2 3 4\n", "expected": "2.50\n", "hidden": False},
            {"input": "3\n2 4 6\n", "expected": "4.00\n", "hidden": False},
            {"input": "3\n1 2 2\n", "expected": "1.67\n", "hidden": True},
            {"input": "2\n-1 0\n", "expected": "-0.50\n", "hidden": True},
        ],
    },
    {
        "id": "medium-01",
        "level": "medium",
        "position": 1,
        "title": "Binary Search",
        "kind": "fix",
        "statement": "Fix the binary search loop. Read n, then n strictly increasing integers, then a target. Print the target's 1-based index, or -1 if it is absent, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, target;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    cin >> target;\n"
            "    int left = 0, right = n - 1;\n"
            "    while (left < right) {  // BUG: skips the final candidate\n"
            "        int mid = left + (right - left) / 2;\n"
            "        if (a[mid] == target) {\n"
            "            cout << mid + 1 << \"\\n\";\n"
            "            return 0;\n"
            "        }\n"
            "        if (a[mid] < target) left = mid + 1;\n"
            "        else right = mid - 1;\n"
            "    }\n"
            "    cout << -1 << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, target;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    cin >> target;\n"
            "    int left = 0, right = n - 1;\n"
            "    while (left <= right) {\n"
            "        int mid = left + (right - left) / 2;\n"
            "        if (a[mid] == target) {\n"
            "            cout << mid + 1 << \"\\n\";\n"
            "            return 0;\n"
            "        }\n"
            "        if (a[mid] < target) left = mid + 1;\n"
            "        else right = mid - 1;\n"
            "    }\n"
            "    cout << -1 << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The search interval is inclusive, so it still contains a candidate when left == right. The condition must be left <= right to check that final element.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "5\n1 3 5 7 9\n7\n", "expected": "4\n", "hidden": False},
            {"input": "5\n1 3 5 7 9\n6\n", "expected": "-1\n", "hidden": False},
            {"input": "1\n42\n42\n", "expected": "1\n", "hidden": True},
            {"input": "4\n2 4 6 8\n2\n", "expected": "1\n", "hidden": True},
        ],
    },
    {
        "id": "medium-02",
        "level": "medium",
        "position": 2,
        "title": "Two Sum with a Hash Map",
        "kind": "complete",
        "statement": "Complete the TODO. Read n, then n integers, then a target; exactly one pair sums to the target. Print the pair's 1-based indices in increasing order, separated by one space and a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, target;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    cin >> target;\n"
            "    unordered_map<int, int> seen;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int complement = target - a[i];\n"
            "        // TODO: report the earlier complement when it exists\n"
            "        seen[a[i]] = i;\n"
            "    }\n"
            "    cout << \"-1 -1\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, target;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    cin >> target;\n"
            "    unordered_map<int, int> seen;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int complement = target - a[i];\n"
            "        if (seen.find(complement) != seen.end()) {\n"
            "            cout << seen[complement] + 1 << \" \" << i + 1 << \"\\n\";\n"
            "            return 0;\n"
            "        }\n"
            "        seen[a[i]] = i;\n"
            "    }\n"
            "    cout << \"-1 -1\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Store each value's earlier index in a hash map. Before inserting the current value, look up target - current; inserting afterward prevents an element from pairing with itself.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "4\n2 7 11 15\n9\n", "expected": "1 2\n", "hidden": False},
            {"input": "5\n1 5 3 8 2\n11\n", "expected": "3 4\n", "hidden": False},
            {"input": "3\n3 2 4\n6\n", "expected": "2 3\n", "hidden": True},
            {"input": "6\n-3 4 3 90 1 2\n0\n", "expected": "1 3\n", "hidden": True},
        ],
    },
    {
        "id": "medium-03",
        "level": "medium",
        "position": 3,
        "title": "Palindrome Check",
        "kind": "complete",
        "statement": "Complete the two-pointer check marked TODO. Read one non-empty string containing no whitespace and print YES if it reads the same in both directions, otherwise NO, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    bool palindrome = true;\n"
            "    int left = 0, right = (int)s.size() - 1;\n"
            "    while (left < right) {\n"
            "        // TODO: set palindrome to false when the characters differ\n"
            "        ++left;\n"
            "        --right;\n"
            "    }\n"
            "    cout << (palindrome ? \"YES\" : \"NO\") << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    bool palindrome = true;\n"
            "    int left = 0, right = (int)s.size() - 1;\n"
            "    while (left < right) {\n"
            "        if (s[left] != s[right]) palindrome = false;\n"
            "        ++left;\n"
            "        --right;\n"
            "    }\n"
            "    cout << (palindrome ? \"YES\" : \"NO\") << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Compare corresponding characters from opposite ends and move both pointers inward. Any mismatch proves the string is not a palindrome.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "racecar\n", "expected": "YES\n", "hidden": False},
            {"input": "hello\n", "expected": "NO\n", "hidden": False},
            {"input": "a\n", "expected": "YES\n", "hidden": True},
            {"input": "abca\n", "expected": "NO\n", "hidden": True},
        ],
    },
    {
        "id": "medium-04",
        "level": "medium",
        "position": 4,
        "title": "Most Frequent Count",
        "kind": "complete",
        "statement": "Complete the TODO. Read n followed by n integers and print the largest number of occurrences of any single value, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    map<int, int> frequency;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        ++frequency[x];\n"
            "    }\n"
            "    int best = 0;\n"
            "    // TODO: find the largest value in frequency\n"
            "    cout << best << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    map<int, int> frequency;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        ++frequency[x];\n"
            "    }\n"
            "    int best = 0;\n"
            "    for (const auto &entry : frequency) {\n"
            "        best = max(best, entry.second);\n"
            "    }\n"
            "    cout << best << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The map associates each input value with its occurrence count. A final scan of those counts finds the maximum frequency, independent of which value owns it.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "6\n1 2 2 3 3 3\n", "expected": "3\n", "hidden": False},
            {"input": "5\n4 4 4 4 4\n", "expected": "5\n", "hidden": False},
            {"input": "6\n7 1 8 1 7 8\n", "expected": "2\n", "hidden": True},
            {"input": "5\n-1 -1 0 2 2\n", "expected": "2\n", "hidden": True},
        ],
    },
    {
        "id": "medium-05",
        "level": "medium",
        "position": 5,
        "title": "Prefix Sum Range Queries",
        "kind": "fix",
        "statement": "Fix the off-by-one range calculation. Read n and n integers, then q and q inclusive 1-based ranges l r. For each range, print its sum on its own line.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, q;\n"
            "    cin >> n;\n"
            "    vector<long long> a(n);\n"
            "    for (long long &x : a) cin >> x;\n"
            "    vector<long long> prefix(n + 1, 0);\n"
            "    for (int i = 1; i <= n; ++i) prefix[i] = prefix[i - 1] + a[i - 1];\n"
            "    cin >> q;\n"
            "    while (q--) {\n"
            "        int l, r;\n"
            "        cin >> l >> r;\n"
            "        cout << prefix[r] - prefix[l] << \"\\n\";  // BUG: subtracts a[l]\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, q;\n"
            "    cin >> n;\n"
            "    vector<long long> a(n);\n"
            "    for (long long &x : a) cin >> x;\n"
            "    vector<long long> prefix(n + 1, 0);\n"
            "    for (int i = 1; i <= n; ++i) prefix[i] = prefix[i - 1] + a[i - 1];\n"
            "    cin >> q;\n"
            "    while (q--) {\n"
            "        int l, r;\n"
            "        cin >> l >> r;\n"
            "        cout << prefix[r] - prefix[l - 1] << \"\\n\";\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "prefix[k] contains the first k array elements. To keep element l in an inclusive range, subtract prefix[l - 1], not prefix[l].",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "5\n1 2 3 4 5\n2\n1 3\n4 5\n", "expected": "6\n9\n", "hidden": False},
            {"input": "3\n10 20 30\n1\n2 3\n", "expected": "50\n", "hidden": False},
            {"input": "4\n10 20 30 40\n2\n2 2\n1 4\n", "expected": "20\n100\n", "hidden": True},
            {"input": "5\n-2 4 1 7 -3\n2\n1 5\n3 4\n", "expected": "7\n8\n", "hidden": True},
        ],
    },
    {
        "id": "medium-06",
        "level": "medium",
        "position": 6,
        "title": "Greatest Common Divisor",
        "kind": "complete",
        "statement": "Complete the TODO using the Euclidean algorithm. Read two non-negative integers a and b, not both zero, and print gcd(a, b) followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long a, b;\n"
            "    cin >> a >> b;\n"
            "    long long gcd = 0;\n"
            "    // TODO: run the Euclidean algorithm and store its result in gcd\n"
            "    cout << gcd << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    long long a, b;\n"
            "    cin >> a >> b;\n"
            "    while (b != 0) {\n"
            "        long long remainder = a % b;\n"
            "        a = b;\n"
            "        b = remainder;\n"
            "    }\n"
            "    long long gcd = a;\n"
            "    cout << gcd << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Replacing (a, b) with (b, a mod b) preserves the gcd and eventually makes b zero. At that point a is the greatest common divisor, including when the original a is zero.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "12 18\n", "expected": "6\n", "hidden": False},
            {"input": "17 5\n", "expected": "1\n", "hidden": False},
            {"input": "100 10\n", "expected": "10\n", "hidden": True},
            {"input": "0 7\n", "expected": "7\n", "hidden": True},
        ],
    },
    {
        "id": "medium-07",
        "level": "medium",
        "position": 7,
        "title": "Bubble Sort",
        "kind": "fix",
        "statement": "Fix the wrong outer loop bound. Read n followed by n integers and print all values in nondecreasing order on one line, separated by single spaces and ending with a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    for (int i = 0; i < n - 2; ++i) {  // BUG: one pass may be missing\n"
            "        for (int j = 0; j < n - i - 1; ++j) {\n"
            "            if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);\n"
            "        }\n"
            "    }\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        if (i) cout << \" \";\n"
            "        cout << a[i];\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    for (int i = 0; i < n - 1; ++i) {\n"
            "        for (int j = 0; j < n - i - 1; ++j) {\n"
            "            if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);\n"
            "        }\n"
            "    }\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        if (i) cout << \" \";\n"
            "        cout << a[i];\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Each full pass moves one more unsorted element into its final position, and n - 1 passes guarantee sorted order. Omitting the last possible pass fails when the smallest value starts at the end.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "5\n3 1 4 2 5\n", "expected": "1 2 3 4 5\n", "hidden": False},
            {"input": "5\n5 4 3 2 1\n", "expected": "1 2 3 4 5\n", "hidden": False},
            {"input": "4\n4 3 2 1\n", "expected": "1 2 3 4\n", "hidden": True},
            {"input": "1\n42\n", "expected": "42\n", "hidden": True},
        ],
    },
    {
        "id": "medium-08",
        "level": "medium",
        "position": 8,
        "title": "Matrix Transpose",
        "kind": "complete",
        "statement": "Complete the TODO assignment. Read r and c, then an r by c integer matrix in row-major order. Print its c by r transpose, with values separated by single spaces and every row on its own line.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int r, c;\n"
            "    cin >> r >> c;\n"
            "    vector<vector<int>> a(r, vector<int>(c));\n"
            "    for (int i = 0; i < r; ++i)\n"
            "        for (int j = 0; j < c; ++j) cin >> a[i][j];\n"
            "    vector<vector<int>> transposed(c, vector<int>(r));\n"
            "    for (int i = 0; i < r; ++i) {\n"
            "        for (int j = 0; j < c; ++j) {\n"
            "            // TODO: copy the correct source element\n"
            "            transposed[j][i] = 0;\n"
            "        }\n"
            "    }\n"
            "    for (int j = 0; j < c; ++j) {\n"
            "        for (int i = 0; i < r; ++i) {\n"
            "            if (i) cout << \" \";\n"
            "            cout << transposed[j][i];\n"
            "        }\n"
            "        cout << \"\\n\";\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int r, c;\n"
            "    cin >> r >> c;\n"
            "    vector<vector<int>> a(r, vector<int>(c));\n"
            "    for (int i = 0; i < r; ++i)\n"
            "        for (int j = 0; j < c; ++j) cin >> a[i][j];\n"
            "    vector<vector<int>> transposed(c, vector<int>(r));\n"
            "    for (int i = 0; i < r; ++i) {\n"
            "        for (int j = 0; j < c; ++j) {\n"
            "            transposed[j][i] = a[i][j];\n"
            "        }\n"
            "    }\n"
            "    for (int j = 0; j < c; ++j) {\n"
            "        for (int i = 0; i < r; ++i) {\n"
            "            if (i) cout << \" \";\n"
            "            cout << transposed[j][i];\n"
            "        }\n"
            "        cout << \"\\n\";\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Transposing exchanges row and column indices, so source element a[i][j] moves to transposed[j][i]. The output therefore has c rows and r columns.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "2 3\n1 2 3\n4 5 6\n", "expected": "1 4\n2 5\n3 6\n", "hidden": False},
            {"input": "3 2\n1 4\n2 5\n3 6\n", "expected": "1 2 3\n4 5 6\n", "hidden": False},
            {"input": "1 4\n7 8 9 10\n", "expected": "7\n8\n9\n10\n", "hidden": True},
            {"input": "2 2\n-1 0\n5 6\n", "expected": "-1 5\n0 6\n", "hidden": True},
        ],
    },
    {
        "id": "medium-09",
        "level": "medium",
        "position": 9,
        "title": "Balanced Parentheses",
        "kind": "complete",
        "statement": "Complete the stack mismatch check marked TODO. Read one non-empty string consisting only of (), [], and {} characters. Print YES if every bracket is correctly nested and closed, otherwise NO, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    stack<char> brackets;\n"
            "    for (char c : s) {\n"
            "        if (c == '(' || c == '[' || c == '{') {\n"
            "            brackets.push(c);\n"
            "        } else {\n"
            "            if (brackets.empty()) {\n"
            "                cout << \"NO\\n\";\n"
            "                return 0;\n"
            "            }\n"
            "            char top = brackets.top();\n"
            "            brackets.pop();\n"
            "            // TODO: reject when top does not match c\n"
            "        }\n"
            "    }\n"
            "    cout << (brackets.empty() ? \"YES\" : \"NO\") << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string s;\n"
            "    cin >> s;\n"
            "    stack<char> brackets;\n"
            "    for (char c : s) {\n"
            "        if (c == '(' || c == '[' || c == '{') {\n"
            "            brackets.push(c);\n"
            "        } else {\n"
            "            if (brackets.empty()) {\n"
            "                cout << \"NO\\n\";\n"
            "                return 0;\n"
            "            }\n"
            "            char top = brackets.top();\n"
            "            brackets.pop();\n"
            "            bool matches = (top == '(' && c == ')') ||\n"
            "                           (top == '[' && c == ']') ||\n"
            "                           (top == '{' && c == '}');\n"
            "            if (!matches) {\n"
            "                cout << \"NO\\n\";\n"
            "                return 0;\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    cout << (brackets.empty() ? \"YES\" : \"NO\") << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "A closing bracket must match the most recent unmatched opening bracket, which is on top of the stack. Matching types and an empty final stack are both necessary.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "()[]{}\n", "expected": "YES\n", "hidden": False},
            {"input": "([)]\n", "expected": "NO\n", "hidden": False},
            {"input": "((\n", "expected": "NO\n", "hidden": True},
            {"input": "{[()]}\n", "expected": "YES\n", "hidden": True},
        ],
    },
    {
        "id": "medium-10",
        "level": "medium",
        "position": 10,
        "title": "Merge Two Sorted Arrays",
        "kind": "fix",
        "statement": "Fix the merge so no remaining elements are lost. Read n and m, then n sorted integers and m sorted integers. Print all n + m values in nondecreasing order on one space-separated line ending with a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<int> a(n), b(m), merged;\n"
            "    for (int &x : a) cin >> x;\n"
            "    for (int &x : b) cin >> x;\n"
            "    int i = 0, j = 0;\n"
            "    while (i < n && j < m) {\n"
            "        if (a[i] <= b[j]) merged.push_back(a[i++]);\n"
            "        else merged.push_back(b[j++]);\n"
            "    }\n"
            "    while (i < n) merged.push_back(a[i++]);\n"
            "    // BUG: values remaining in b are not copied\n"
            "    for (int k = 0; k < (int)merged.size(); ++k) {\n"
            "        if (k) cout << \" \";\n"
            "        cout << merged[k];\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<int> a(n), b(m), merged;\n"
            "    for (int &x : a) cin >> x;\n"
            "    for (int &x : b) cin >> x;\n"
            "    int i = 0, j = 0;\n"
            "    while (i < n && j < m) {\n"
            "        if (a[i] <= b[j]) merged.push_back(a[i++]);\n"
            "        else merged.push_back(b[j++]);\n"
            "    }\n"
            "    while (i < n) merged.push_back(a[i++]);\n"
            "    while (j < m) merged.push_back(b[j++]);\n"
            "    for (int k = 0; k < (int)merged.size(); ++k) {\n"
            "        if (k) cout << \" \";\n"
            "        cout << merged[k];\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "The main merge loop stops as soon as either input is exhausted. Both tails must then be copied, although only one tail can be non-empty.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "3 3\n1 3 5\n2 4 6\n", "expected": "1 2 3 4 5 6\n", "hidden": False},
            {"input": "2 2\n1 4\n2 3\n", "expected": "1 2 3 4\n", "hidden": False},
            {"input": "1 3\n0\n1 2 3\n", "expected": "0 1 2 3\n", "hidden": True},
            {"input": "1 1\n5\n5\n", "expected": "5 5\n", "hidden": True},
        ],
    },
    {
        "id": "hard-01",
        "level": "hard",
        "position": 1,
        "title": "Longest Increasing Subsequence",
        "kind": "complete",
        "statement": "Complete the dynamic-programming transition marked TODO. Read n followed by n integers and print the length of the longest strictly increasing subsequence, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    vector<int> dp(n, 1);\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        for (int j = 0; j < i; ++j) {\n"
            "            // TODO: extend a subsequence ending at j when possible\n"
            "        }\n"
            "    }\n"
            "    int answer = 1;\n"
            "    for (int length : dp) answer = max(answer, length);\n"
            "    cout << answer << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<int> a(n);\n"
            "    for (int &x : a) cin >> x;\n"
            "    vector<int> dp(n, 1);\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        for (int j = 0; j < i; ++j) {\n"
            "            if (a[j] < a[i]) dp[i] = max(dp[i], dp[j] + 1);\n"
            "        }\n"
            "    }\n"
            "    int answer = 1;\n"
            "    for (int length : dp) answer = max(answer, length);\n"
            "    cout << answer << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "dp[i] is the best increasing subsequence length ending at i. Any earlier smaller value can be extended, so take the maximum of dp[j] + 1 over all valid j.",
        "time_limit_ms": 2000,
        "memory_mb": 256,
        "tests": [
            {"input": "8\n10 9 2 5 3 7 101 18\n", "expected": "4\n", "hidden": False},
            {"input": "5\n1 2 3 4 5\n", "expected": "5\n", "hidden": False},
            {"input": "6\n5 4 3 2 1 0\n", "expected": "1\n", "hidden": True},
            {"input": "7\n2 2 3 3 1 4 5\n", "expected": "4\n", "hidden": True},
        ],
    },
    {
        "id": "hard-02",
        "level": "hard",
        "position": 2,
        "title": "Dijkstra Shortest Path",
        "kind": "fix",
        "statement": "Fix the traversal to implement Dijkstra's algorithm. Read n and m, then m undirected edges u v w with 1-based vertices and positive integer weights. Print the shortest distance from vertex 1 to vertex n, or -1 if unreachable, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<vector<pair<int, int>>> graph(n + 1);\n"
            "    for (int i = 0; i < m; ++i) {\n"
            "        int u, v, w;\n"
            "        cin >> u >> v >> w;\n"
            "        graph[u].push_back({v, w});\n"
            "        graph[v].push_back({u, w});\n"
            "    }\n"
            "    const long long INF = numeric_limits<long long>::max();\n"
            "    vector<long long> dist(n + 1, INF);\n"
            "    vector<bool> seen(n + 1, false);\n"
            "    queue<int> pending;\n"
            "    dist[1] = 0;\n"
            "    seen[1] = true;\n"
            "    pending.push(1);\n"
            "    while (!pending.empty()) {\n"
            "        int u = pending.front();\n"
            "        pending.pop();\n"
            "        for (auto [v, w] : graph[u]) {\n"
            "            if (!seen[v]) {  // BUG: first discovery may use a longer path\n"
            "                seen[v] = true;\n"
            "                dist[v] = dist[u] + w;\n"
            "                pending.push(v);\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    cout << (dist[n] == INF ? -1LL : dist[n]) << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<vector<pair<int, int>>> graph(n + 1);\n"
            "    for (int i = 0; i < m; ++i) {\n"
            "        int u, v, w;\n"
            "        cin >> u >> v >> w;\n"
            "        graph[u].push_back({v, w});\n"
            "        graph[v].push_back({u, w});\n"
            "    }\n"
            "    const long long INF = numeric_limits<long long>::max();\n"
            "    vector<long long> dist(n + 1, INF);\n"
            "    priority_queue<pair<long long, int>, vector<pair<long long, int>>,\n"
            "                   greater<pair<long long, int>>> pending;\n"
            "    dist[1] = 0;\n"
            "    pending.push({0, 1});\n"
            "    while (!pending.empty()) {\n"
            "        auto [d, u] = pending.top();\n"
            "        pending.pop();\n"
            "        if (d != dist[u]) continue;\n"
            "        for (auto [v, w] : graph[u]) {\n"
            "            if (d + w < dist[v]) {\n"
            "                dist[v] = d + w;\n"
            "                pending.push({dist[v], v});\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    cout << (dist[n] == INF ? -1LL : dist[n]) << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Marking a vertex on its first FIFO discovery can lock in a longer path. Dijkstra instead processes the smallest current distance with a min-priority queue and relaxes every shorter path found.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "3 3\n1 3 10\n1 2 1\n2 3 1\n", "expected": "2\n", "hidden": False},
            {"input": "2 1\n1 2 7\n", "expected": "7\n", "hidden": False},
            {"input": "4 2\n1 2 5\n3 4 1\n", "expected": "-1\n", "hidden": True},
            {"input": "5 6\n1 3 8\n1 2 1\n2 3 2\n3 4 1\n4 5 1\n2 5 20\n", "expected": "5\n", "hidden": True},
        ],
    },
    {
        "id": "hard-03",
        "level": "hard",
        "position": 3,
        "title": "0/1 Knapsack",
        "kind": "complete",
        "statement": "Complete the TODO transition. Read n and capacity W, then n lines containing an item's integer weight and value. Print the maximum total value using each item at most once without exceeding W, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, W;\n"
            "    cin >> n >> W;\n"
            "    vector<int> weight(n), value(n);\n"
            "    for (int i = 0; i < n; ++i) cin >> weight[i] >> value[i];\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(W + 1, 0));\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int w = 0; w <= W; ++w) {\n"
            "            dp[i][w] = dp[i - 1][w];\n"
            "            // TODO: also consider taking item i - 1 when it fits\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][W] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, W;\n"
            "    cin >> n >> W;\n"
            "    vector<int> weight(n), value(n);\n"
            "    for (int i = 0; i < n; ++i) cin >> weight[i] >> value[i];\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(W + 1, 0));\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int w = 0; w <= W; ++w) {\n"
            "            dp[i][w] = dp[i - 1][w];\n"
            "            if (weight[i - 1] <= w) {\n"
            "                dp[i][w] = max(dp[i][w],\n"
            "                               dp[i - 1][w - weight[i - 1]] + value[i - 1]);\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][W] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "For each item and capacity, choose the better of skipping the item or taking it. Taking it uses the previous row at the remaining capacity, ensuring the item is used only once.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "3 5\n2 3\n3 4\n4 5\n", "expected": "7\n", "hidden": False},
            {"input": "4 7\n1 1\n3 4\n4 5\n5 7\n", "expected": "9\n", "hidden": False},
            {"input": "3 1\n2 10\n3 20\n4 30\n", "expected": "0\n", "hidden": True},
            {"input": "4 5\n2 6\n2 7\n3 9\n5 20\n", "expected": "20\n", "hidden": True},
        ],
    },
    {
        "id": "hard-04",
        "level": "hard",
        "position": 4,
        "title": "Top K Most Frequent Values",
        "kind": "complete",
        "statement": "Complete the TODO ordering. Read n and k, then n integers, where k is at most the number of distinct values. Print the k values with highest frequency on one space-separated line; break ties by smaller value, and end with a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, k;\n"
            "    cin >> n >> k;\n"
            "    map<int, int> frequency;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        ++frequency[x];\n"
            "    }\n"
            "    vector<pair<int, int>> items;  // {value, count}\n"
            "    for (const auto &entry : frequency) items.push_back({entry.first, entry.second});\n"
            "    sort(items.begin(), items.end());  // TODO: use the required frequency order\n"
            "    for (int i = 0; i < k; ++i) {\n"
            "        if (i) cout << \" \";\n"
            "        cout << items[i].first;\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, k;\n"
            "    cin >> n >> k;\n"
            "    map<int, int> frequency;\n"
            "    for (int i = 0; i < n; ++i) {\n"
            "        int x;\n"
            "        cin >> x;\n"
            "        ++frequency[x];\n"
            "    }\n"
            "    vector<pair<int, int>> items;  // {value, count}\n"
            "    for (const auto &entry : frequency) items.push_back({entry.first, entry.second});\n"
            "    sort(items.begin(), items.end(), [](const auto &a, const auto &b) {\n"
            "        if (a.second != b.second) return a.second > b.second;\n"
            "        return a.first < b.first;\n"
            "    });\n"
            "    for (int i = 0; i < k; ++i) {\n"
            "        if (i) cout << \" \";\n"
            "        cout << items[i].first;\n"
            "    }\n"
            "    cout << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Count each value, then sort value-count pairs by decreasing count. When counts match, comparing the values in increasing order supplies the deterministic tie-break.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "8 3\n1 2 2 3 3 3 4 4\n", "expected": "3 2 4\n", "hidden": False},
            {"input": "5 2\n5 5 5 1 2\n", "expected": "5 1\n", "hidden": False},
            {"input": "8 4\n-1 -1 0 0 2 2 3 3\n", "expected": "-1 0 2 3\n", "hidden": True},
            {"input": "7 3\n9 9 9 8 8 7 7\n", "expected": "9 7 8\n", "hidden": True},
        ],
    },
    {
        "id": "hard-05",
        "level": "hard",
        "position": 5,
        "title": "N-Queens Solution Count",
        "kind": "complete",
        "statement": "Complete the recursive search marked TODO. Read an integer n with 1 <= n <= 8 and print the number of ways to place n non-attacking queens on an n by n chessboard, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "void solve(int row, int n, vector<bool> &columns, vector<bool> &diag1,\n"
            "           vector<bool> &diag2, int &count) {\n"
            "    if (row == n) {\n"
            "        ++count;\n"
            "        return;\n"
            "    }\n"
            "    for (int col = 0; col < n; ++col) {\n"
            "        // TODO: skip attacks, place, recurse, and remove the queen\n"
            "    }\n"
            "}\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<bool> columns(n, false), diag1(2 * n - 1, false);\n"
            "    vector<bool> diag2(2 * n - 1, false);\n"
            "    int count = 0;\n"
            "    solve(0, n, columns, diag1, diag2, count);\n"
            "    cout << count << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "void solve(int row, int n, vector<bool> &columns, vector<bool> &diag1,\n"
            "           vector<bool> &diag2, int &count) {\n"
            "    if (row == n) {\n"
            "        ++count;\n"
            "        return;\n"
            "    }\n"
            "    for (int col = 0; col < n; ++col) {\n"
            "        if (columns[col] || diag1[row + col] || diag2[row - col + n - 1]) {\n"
            "            continue;\n"
            "        }\n"
            "        columns[col] = diag1[row + col] = diag2[row - col + n - 1] = true;\n"
            "        solve(row + 1, n, columns, diag1, diag2, count);\n"
            "        columns[col] = diag1[row + col] = diag2[row - col + n - 1] = false;\n"
            "    }\n"
            "}\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<bool> columns(n, false), diag1(2 * n - 1, false);\n"
            "    vector<bool> diag2(2 * n - 1, false);\n"
            "    int count = 0;\n"
            "    solve(0, n, columns, diag1, diag2, count);\n"
            "    cout << count << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Place one queen per row and track occupied columns and both diagonal families. Backtracking restores all three markers after each recursive placement so every board arrangement is explored.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "4\n", "expected": "2\n", "hidden": False},
            {"input": "1\n", "expected": "1\n", "hidden": False},
            {"input": "6\n", "expected": "4\n", "hidden": True},
            {"input": "8\n", "expected": "92\n", "hidden": True},
        ],
    },
    {
        "id": "hard-06",
        "level": "hard",
        "position": 6,
        "title": "Edit Distance",
        "kind": "fix",
        "statement": "Fix the dynamic-programming recurrence. Read two non-empty whitespace-free strings a and b and print their Levenshtein edit distance using insertion, deletion, and replacement, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string a, b;\n"
            "    cin >> a >> b;\n"
            "    int n = a.size(), m = b.size();\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));\n"
            "    for (int i = 0; i <= n; ++i) dp[i][0] = i;\n"
            "    for (int j = 0; j <= m; ++j) dp[0][j] = j;\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int j = 1; j <= m; ++j) {\n"
            "            dp[i][j] = min({dp[i - 1][j] + 1, dp[i][j - 1] + 1,\n"
            "                            dp[i - 1][j - 1] + 1});  // BUG: matches cost 0\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][m] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string a, b;\n"
            "    cin >> a >> b;\n"
            "    int n = a.size(), m = b.size();\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));\n"
            "    for (int i = 0; i <= n; ++i) dp[i][0] = i;\n"
            "    for (int j = 0; j <= m; ++j) dp[0][j] = j;\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int j = 1; j <= m; ++j) {\n"
            "            int substitution = (a[i - 1] == b[j - 1] ? 0 : 1);\n"
            "            dp[i][j] = min({dp[i - 1][j] + 1, dp[i][j - 1] + 1,\n"
            "                            dp[i - 1][j - 1] + substitution});\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][m] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "A diagonal transition costs zero when the current characters match and one otherwise. The starter always charges one, incorrectly changing even identical strings.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "kitten sitting\n", "expected": "3\n", "hidden": False},
            {"input": "flaw lawn\n", "expected": "2\n", "hidden": False},
            {"input": "abc abc\n", "expected": "0\n", "hidden": True},
            {"input": "a b\n", "expected": "1\n", "hidden": True},
        ],
    },
    {
        "id": "hard-07",
        "level": "hard",
        "position": 7,
        "title": "Connected Components with Union-Find",
        "kind": "complete",
        "statement": "Complete the union operation marked TODO. Read n vertices and m undirected edges, then m pairs u v using 1-based labels. Print the number of connected components, including isolated vertices, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<pair<int, int>> edges(m);\n"
            "    for (auto &edge : edges) cin >> edge.first >> edge.second;\n"
            "    vector<int> parent(n + 1);\n"
            "    iota(parent.begin(), parent.end(), 0);\n"
            "    function<int(int)> find = [&](int x) -> int {\n"
            "        if (parent[x] == x) return x;\n"
            "        return parent[x] = find(parent[x]);\n"
            "    };\n"
            "    int components = n;\n"
            "    for (auto [u, v] : edges) {\n"
            "        int rootU = find(u), rootV = find(v);\n"
            "        // TODO: join different roots and update components\n"
            "    }\n"
            "    cout << components << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, m;\n"
            "    cin >> n >> m;\n"
            "    vector<pair<int, int>> edges(m);\n"
            "    for (auto &edge : edges) cin >> edge.first >> edge.second;\n"
            "    vector<int> parent(n + 1);\n"
            "    iota(parent.begin(), parent.end(), 0);\n"
            "    function<int(int)> find = [&](int x) -> int {\n"
            "        if (parent[x] == x) return x;\n"
            "        return parent[x] = find(parent[x]);\n"
            "    };\n"
            "    int components = n;\n"
            "    for (auto [u, v] : edges) {\n"
            "        int rootU = find(u), rootV = find(v);\n"
            "        if (rootU != rootV) {\n"
            "            parent[rootV] = rootU;\n"
            "            --components;\n"
            "        }\n"
            "    }\n"
            "    cout << components << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Initially every vertex is its own component. Each edge joining two different roots merges two components and decreases the count; an edge within one component changes nothing.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "5 2\n1 2\n2 3\n", "expected": "3\n", "hidden": False},
            {"input": "4 4\n1 2\n2 3\n3 1\n3 4\n", "expected": "1\n", "hidden": False},
            {"input": "5 0\n", "expected": "5\n", "hidden": True},
            {"input": "6 5\n1 2\n3 4\n4 5\n2 6\n5 3\n", "expected": "2\n", "hidden": True},
        ],
    },
    {
        "id": "hard-08",
        "level": "hard",
        "position": 8,
        "title": "Maximum Subarray Sum",
        "kind": "fix",
        "statement": "Fix Kadane's algorithm so it handles all-negative arrays. Read n followed by n integers and print the maximum sum of any non-empty contiguous subarray, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<long long> a(n);\n"
            "    for (long long &x : a) cin >> x;\n"
            "    long long current = 0, best = 0;  // BUG: permits an empty subarray\n"
            "    for (long long x : a) {\n"
            "        current += x;\n"
            "        if (current < 0) current = 0;\n"
            "        best = max(best, current);\n"
            "    }\n"
            "    cout << best << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n;\n"
            "    cin >> n;\n"
            "    vector<long long> a(n);\n"
            "    for (long long &x : a) cin >> x;\n"
            "    long long current = a[0], best = a[0];\n"
            "    for (int i = 1; i < n; ++i) {\n"
            "        current = max(a[i], current + a[i]);\n"
            "        best = max(best, current);\n"
            "    }\n"
            "    cout << best << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Resetting current to zero allows an empty subarray, which incorrectly beats every negative sum. Starting with a[0] and choosing between restarting at a[i] or extending the previous sum preserves the non-empty requirement.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "8\n-2 1 -3 4 -1 2 1 -5 4\n", "expected": "6\n", "hidden": False},
            {"input": "5\n1 2 3 4 5\n", "expected": "15\n", "hidden": False},
            {"input": "4\n-8 -3 -6 -2\n", "expected": "-2\n", "hidden": True},
            {"input": "5\n-5 -1 -3 -2 -4\n", "expected": "-1\n", "hidden": True},
        ],
    },
    {
        "id": "hard-09",
        "level": "hard",
        "position": 9,
        "title": "Longest Common Subsequence",
        "kind": "complete",
        "statement": "Complete the dynamic-programming recurrence marked TODO. Read two non-empty whitespace-free strings a and b and print the length of their longest common subsequence, followed by a newline.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string a, b;\n"
            "    cin >> a >> b;\n"
            "    int n = a.size(), m = b.size();\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int j = 1; j <= m; ++j) {\n"
            "            // TODO: handle matching and non-matching final characters\n"
            "            dp[i][j] = 0;\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][m] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    string a, b;\n"
            "    cin >> a >> b;\n"
            "    int n = a.size(), m = b.size();\n"
            "    vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));\n"
            "    for (int i = 1; i <= n; ++i) {\n"
            "        for (int j = 1; j <= m; ++j) {\n"
            "            if (a[i - 1] == b[j - 1]) {\n"
            "                dp[i][j] = dp[i - 1][j - 1] + 1;\n"
            "            } else {\n"
            "                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    cout << dp[n][m] << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "Matching final characters extend the best subsequence of the two shorter prefixes. Otherwise, discard one final character from either string and keep the better result.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "abcde ace\n", "expected": "3\n", "hidden": False},
            {"input": "abc def\n", "expected": "0\n", "hidden": False},
            {"input": "aggtab gxtxayb\n", "expected": "4\n", "hidden": True},
            {"input": "aaaa aa\n", "expected": "2\n", "hidden": True},
        ],
    },
    {
        "id": "hard-10",
        "level": "hard",
        "position": 10,
        "title": "Segment Tree Range Sum Queries",
        "kind": "complete",
        "statement": "Complete the range query marked TODO. Read n and q, then n integers, then q operations: 1 l r asks for the inclusive 1-based range sum, while 2 i x sets element i to x. Print each type-1 answer on its own line.",
        "starter": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, q;\n"
            "    cin >> n >> q;\n"
            "    int size = 1;\n"
            "    while (size < n) size *= 2;\n"
            "    vector<long long> tree(2 * size, 0);\n"
            "    for (int i = 0; i < n; ++i) cin >> tree[size + i];\n"
            "    for (int i = size - 1; i >= 1; --i) tree[i] = tree[2 * i] + tree[2 * i + 1];\n"
            "    while (q--) {\n"
            "        int type;\n"
            "        cin >> type;\n"
            "        if (type == 1) {\n"
            "            int l, r;\n"
            "            cin >> l >> r;\n"
            "            long long sum = 0;\n"
            "            // TODO: sum the inclusive range [l, r] using the tree\n"
            "            cout << sum << \"\\n\";\n"
            "        } else {\n"
            "            int index;\n"
            "            long long x;\n"
            "            cin >> index >> x;\n"
            "            int pos = size + index - 1;\n"
            "            tree[pos] = x;\n"
            "            pos /= 2;\n"
            "            while (pos >= 1) {\n"
            "                tree[pos] = tree[2 * pos] + tree[2 * pos + 1];\n"
            "                pos /= 2;\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "solution": (
            "#include <bits/stdc++.h>\n"
            "using namespace std;\n"
            "\n"
            "int main() {\n"
            "    int n, q;\n"
            "    cin >> n >> q;\n"
            "    int size = 1;\n"
            "    while (size < n) size *= 2;\n"
            "    vector<long long> tree(2 * size, 0);\n"
            "    for (int i = 0; i < n; ++i) cin >> tree[size + i];\n"
            "    for (int i = size - 1; i >= 1; --i) tree[i] = tree[2 * i] + tree[2 * i + 1];\n"
            "    while (q--) {\n"
            "        int type;\n"
            "        cin >> type;\n"
            "        if (type == 1) {\n"
            "            int l, r;\n"
            "            cin >> l >> r;\n"
            "            l = size + l - 1;\n"
            "            r = size + r;  // half-open leaf interval\n"
            "            long long sum = 0;\n"
            "            while (l < r) {\n"
            "                if (l & 1) sum += tree[l++];\n"
            "                if (r & 1) sum += tree[--r];\n"
            "                l /= 2;\n"
            "                r /= 2;\n"
            "            }\n"
            "            cout << sum << \"\\n\";\n"
            "        } else {\n"
            "            int index;\n"
            "            long long x;\n"
            "            cin >> index >> x;\n"
            "            int pos = size + index - 1;\n"
            "            tree[pos] = x;\n"
            "            pos /= 2;\n"
            "            while (pos >= 1) {\n"
            "                tree[pos] = tree[2 * pos] + tree[2 * pos + 1];\n"
            "                pos /= 2;\n"
            "            }\n"
            "        }\n"
            "    }\n"
            "    return 0;\n"
            "}\n"
        ),
        "explanation": "An iterative segment tree stores leaves from size onward and each parent's sum above them. Queries decompose a half-open interval into disjoint nodes, while point updates recompute every ancestor.",
        "time_limit_ms": 3000,
        "memory_mb": 256,
        "tests": [
            {"input": "5 3\n1 2 3 4 5\n1 1 3\n1 2 5\n2 3 10\n", "expected": "6\n14\n", "hidden": False},
            {"input": "4 4\n5 6 7 8\n2 2 10\n1 1 2\n1 2 4\n1 4 4\n", "expected": "15\n25\n8\n", "hidden": False},
            {"input": "1 3\n42\n1 1 1\n2 1 -5\n1 1 1\n", "expected": "42\n-5\n", "hidden": True},
            {"input": "6 6\n3 -1 4 0 2 5\n1 2 4\n2 4 6\n1 1 6\n2 1 1\n1 1 3\n1 3 5\n", "expected": "3\n19\n4\n12\n", "hidden": True},
        ],
    },
]
