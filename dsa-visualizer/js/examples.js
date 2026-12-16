/* examples.js — each example: solution A (brute force) + solution B (optimal), each in JS / C++ / Java,
   plus the visual input (args, one JS literal per line) and a generator for the complexity probe. */
(typeof window !== "undefined" ? window : globalThis).DSA_EXAMPLES = [
  {
    name: 'Two Sum — brute force vs hash map', entry: 'twoSum',
    args: '[5, 3, 8, 1, 6, 4]\n10', expected: '[4, 5]',
    gen: 'n => [Array.from({length: n}, (_, i) => i * 2), -1]', sizes: '8, 16, 32, 64, 128, 256, 512',
    a: { label: 'Brute force',
      js: `function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}`,
      py: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        for i in range(len(nums)):
            for j in range(i + 1, len(nums)):
                if nums[i] + nums[j] == target:
                    return [i, j]
        return []`,
      cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        for (int i = 0; i < nums.size(); i++) {
            for (int j = i + 1; j < nums.size(); j++) {
                if (nums[i] + nums[j] == target) {
                    return {i, j};
                }
            }
        }
        return {};
    }
};`,
      java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) {
                    return new int[]{i, j};
                }
            }
        }
        return new int[0];
    }
}` },
    b: { label: 'Hash map',
      js: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) {
      return [seen.get(need), i];
    }
    seen.set(nums[i], i);
  }
  return [];
}`,
      py: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i in range(len(nums)):
            need = target - nums[i]
            if need in seen:
                return [seen[need], i]
            seen[nums[i]] = i
        return []`,
      cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> seen;
        for (int i = 0; i < nums.size(); i++) {
            int need = target - nums[i];
            if (seen.count(need)) {
                return {seen[need], i};
            }
            seen[nums[i]] = i;
        }
        return {};
    }
};`,
      java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            if (seen.containsKey(need)) {
                return new int[]{seen.get(need), i};
            }
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}` }
  },
  {
    name: 'Search sorted array — linear vs binary search', entry: 'search',
    args: '[1, 3, 5, 7, 9, 11, 13, 15, 17, 19]\n13', expected: '6',
    gen: 'n => [Array.from({length: n}, (_, i) => i * 2), -1]', sizes: '8, 16, 32, 64, 128, 256, 512, 1024, 2048',
    a: { label: 'Linear scan',
      js: `function search(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === target) {
      return i;
    }
  }
  return -1;
}`,
      py: `class Solution:
    def search(self, nums: List[int], target: int) -> int:
        for i in range(len(nums)):
            if nums[i] == target:
                return i
        return -1`,
      cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        for (int i = 0; i < nums.size(); i++) {
            if (nums[i] == target) {
                return i;
            }
        }
        return -1;
    }
};`,
      java: `class Solution {
    public int search(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            if (nums[i] == target) {
                return i;
            }
        }
        return -1;
    }
}` },
    b: { label: 'Binary search',
      js: `function search(nums, target) {
  let left = 0;
  let right = nums.length - 1;
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] === target) {
      return mid;
    } else if (nums[mid] < target) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  return -1;
}`,
      py: `class Solution:
    def search(self, nums: List[int], target: int) -> int:
        lo, hi = 0, len(nums) - 1
        while lo <= hi:
            mid = (lo + hi) // 2
            if nums[mid] == target:
                return mid
            if nums[mid] < target:
                lo = mid + 1
            else:
                hi = mid - 1
        return -1`,
      cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int left = 0;
        int right = nums.size() - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) {
                return mid;
            } else if (nums[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return -1;
    }
};`,
      java: `class Solution {
    public int search(int[] nums, int target) {
        int left = 0;
        int right = nums.length - 1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) {
                return mid;
            } else if (nums[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return -1;
    }
}` }
  },
  {
    name: 'Fibonacci — plain recursion vs dynamic programming', entry: 'fib',
    args: '5', expected: '5',
    gen: 'n => [n]', sizes: '4, 8, 12, 16, 20, 22',
    a: { label: 'Recursion',
      js: `function fib(n) {
  if (n < 2) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}`,
      py: `class Solution:
    def fib(self, n: int) -> int:
        if n < 2:
            return n
        return self.fib(n - 1) + self.fib(n - 2)`,
      cpp: `class Solution {
public:
    int fib(int n) {
        if (n < 2) {
            return n;
        }
        return fib(n - 1) + fib(n - 2);
    }
};`,
      java: `class Solution {
    public int fib(int n) {
        if (n < 2) {
            return n;
        }
        return fib(n - 1) + fib(n - 2);
    }
}` },
    b: { label: 'DP table',
      js: `function fib(n) {
  if (n < 2) return n;
  const dp = new Array(n + 1).fill(0);
  dp[1] = 1;
  for (let i = 2; i <= n; i++) {
    dp[i] = dp[i - 1] + dp[i - 2];
  }
  return dp[n];
}`,
      py: `class Solution:
    def fib(self, n: int) -> int:
        if n < 2:
            return n
        dp = [0] * (n + 1)
        dp[1] = 1
        for i in range(2, n + 1):
            dp[i] = dp[i - 1] + dp[i - 2]
        return dp[n]`,
      cpp: `class Solution {
public:
    int fib(int n) {
        if (n < 2) return n;
        vector<int> dp(n + 1, 0);
        dp[1] = 1;
        for (int i = 2; i <= n; i++) {
            dp[i] = dp[i - 1] + dp[i - 2];
        }
        return dp[n];
    }
};`,
      java: `class Solution {
    public int fib(int n) {
        if (n < 2) return n;
        int[] dp = new int[n + 1];
        dp[1] = 1;
        for (int i = 2; i <= n; i++) {
            dp[i] = dp[i - 1] + dp[i - 2];
        }
        return dp[n];
    }
}` }
  },
  {
    name: 'Maximum subarray — brute force vs Kadane', entry: 'maxSubArray',
    args: '[-2, 1, -3, 4, -1, 2, 1, -5, 4]', expected: '6',
    gen: 'n => [Array.from({length: n}, (_, i) => (i % 7) - 3)]', sizes: '8, 16, 32, 64, 128, 256, 512',
    a: { label: 'Brute force',
      js: `function maxSubArray(nums) {
  let best = -Infinity;
  for (let i = 0; i < nums.length; i++) {
    let sum = 0;
    for (let j = i; j < nums.length; j++) {
      sum += nums[j];
      best = Math.max(best, sum);
    }
  }
  return best;
}`,
      py: `class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        best = nums[0]
        for i in range(len(nums)):
            total = 0
            for j in range(i, len(nums)):
                total += nums[j]
                best = max(best, total)
        return best`,
      cpp: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int best = INT_MIN;
        for (int i = 0; i < nums.size(); i++) {
            int sum = 0;
            for (int j = i; j < nums.size(); j++) {
                sum += nums[j];
                best = max(best, sum);
            }
        }
        return best;
    }
};`,
      java: `class Solution {
    public int maxSubArray(int[] nums) {
        int best = Integer.MIN_VALUE;
        for (int i = 0; i < nums.length; i++) {
            int sum = 0;
            for (int j = i; j < nums.length; j++) {
                sum += nums[j];
                best = Math.max(best, sum);
            }
        }
        return best;
    }
}` },
    b: { label: 'Kadane',
      js: `function maxSubArray(nums) {
  let best = nums[0];
  let cur = nums[0];
  for (let i = 1; i < nums.length; i++) {
    cur = Math.max(nums[i], cur + nums[i]);
    best = Math.max(best, cur);
  }
  return best;
}`,
      py: `class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        best = cur = nums[0]
        for i in range(1, len(nums)):
            cur = max(nums[i], cur + nums[i])
            best = max(best, cur)
        return best`,
      cpp: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int best = nums[0];
        int cur = nums[0];
        for (int i = 1; i < nums.size(); i++) {
            cur = max(nums[i], cur + nums[i]);
            best = max(best, cur);
        }
        return best;
    }
};`,
      java: `class Solution {
    public int maxSubArray(int[] nums) {
        int best = nums[0];
        int cur = nums[0];
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);
            best = Math.max(best, cur);
        }
        return best;
    }
}` }
  },
  {
    name: 'Longest common subsequence — recursion vs 2D DP', entry: 'lcs',
    args: '"abcde"\n"ace"', expected: '3',
    gen: 'n => ["abcdefghijklmnop".slice(0, n), "acegikmoqsuwy".slice(0, n)]', sizes: '2, 3, 4, 5, 6, 7, 8, 9',
    a: { label: 'Recursion',
      js: `function lcs(a, b) {
  function go(i, j) {
    if (i === a.length || j === b.length) return 0;
    if (a[i] === b[j]) return 1 + go(i + 1, j + 1);
    return Math.max(go(i + 1, j), go(i, j + 1));
  }
  return go(0, 0);
}`,
      py: `class Solution:
    def go(self, a: str, b: str, i: int, j: int) -> int:
        if i == len(a) or j == len(b):
            return 0
        if a[i] == b[j]:
            return 1 + self.go(a, b, i + 1, j + 1)
        return max(self.go(a, b, i + 1, j), self.go(a, b, i, j + 1))

    def lcs(self, a: str, b: str) -> int:
        return self.go(a, b, 0, 0)`,
      cpp: `class Solution {
public:
    int go(string& a, string& b, int i, int j) {
        if (i == a.size() || j == b.size()) return 0;
        if (a[i] == b[j]) return 1 + go(a, b, i + 1, j + 1);
        return max(go(a, b, i + 1, j), go(a, b, i, j + 1));
    }
    int lcs(string a, string b) {
        return go(a, b, 0, 0);
    }
};`,
      java: `class Solution {
    int go(String a, String b, int i, int j) {
        if (i == a.length() || j == b.length()) return 0;
        if (a.charAt(i) == b.charAt(j)) return 1 + go(a, b, i + 1, j + 1);
        return Math.max(go(a, b, i + 1, j), go(a, b, i, j + 1));
    }
    public int lcs(String a, String b) {
        return go(a, b, 0, 0);
    }
}` },
    b: { label: '2D DP table',
      js: `function lcs(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp[m][n];
}`,
      py: `class Solution:
    def lcs(self, a: str, b: str) -> int:
        m, n = len(a), len(b)
        dp = [[0] * (n + 1) for _ in range(m + 1)]
        for i in range(1, m + 1):
            for j in range(1, n + 1):
                if a[i - 1] == b[j - 1]:
                    dp[i][j] = dp[i - 1][j - 1] + 1
                else:
                    dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
        return dp[m][n]`,
      cpp: `class Solution {
public:
    int lcs(string a, string b) {
        int m = a.size(), n = b.size();
        vector<vector<int>> dp(m + 1, vector<int>(n + 1, 0));
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (a[i - 1] == b[j - 1]) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                } else {
                    dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);
                }
            }
        }
        return dp[m][n];
    }
};`,
      java: `class Solution {
    public int lcs(String a, String b) {
        int m = a.length(), n = b.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (a.charAt(i - 1) == b.charAt(j - 1)) {
                    dp[i][j] = dp[i - 1][j - 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
                }
            }
        }
        return dp[m][n];
    }
}` }
  },
  {
    name: 'Sort — bubble sort vs insertion sort', entry: 'sortArray',
    args: '[5, 2, 9, 1, 7, 3]', expected: '[1, 2, 3, 5, 7, 9]',
    gen: 'n => [Array.from({length: n}, (_, i) => n - i)]', sizes: '8, 16, 32, 64, 128, 256',
    a: { label: 'Bubble sort',
      js: `function sortArray(nums) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length - 1 - i; j++) {
      if (nums[j] > nums[j + 1]) {
        const tmp = nums[j];
        nums[j] = nums[j + 1];
        nums[j + 1] = tmp;
      }
    }
  }
  return nums;
}`,
      py: `class Solution:
    def sortArray(self, nums: List[int]) -> List[int]:
        n = len(nums)
        for i in range(n - 1):
            for j in range(n - 1 - i):
                if nums[j] > nums[j + 1]:
                    nums[j], nums[j + 1] = nums[j + 1], nums[j]
        return nums`,
      cpp: `class Solution {
public:
    vector<int> sortArray(vector<int>& nums) {
        for (int i = 0; i < nums.size(); i++) {
            for (int j = 0; j < (int)nums.size() - 1 - i; j++) {
                if (nums[j] > nums[j + 1]) {
                    int tmp = nums[j];
                    nums[j] = nums[j + 1];
                    nums[j + 1] = tmp;
                }
            }
        }
        return nums;
    }
};`,
      java: `class Solution {
    public int[] sortArray(int[] nums) {
        for (int i = 0; i < nums.length; i++) {
            for (int j = 0; j < nums.length - 1 - i; j++) {
                if (nums[j] > nums[j + 1]) {
                    int tmp = nums[j];
                    nums[j] = nums[j + 1];
                    nums[j + 1] = tmp;
                }
            }
        }
        return nums;
    }
}` },
    b: { label: 'Insertion sort',
      js: `function sortArray(nums) {
  for (let i = 1; i < nums.length; i++) {
    const key = nums[i];
    let j = i - 1;
    while (j >= 0 && nums[j] > key) {
      nums[j + 1] = nums[j];
      j--;
    }
    nums[j + 1] = key;
  }
  return nums;
}`,
      py: `class Solution:
    def sortArray(self, nums: List[int]) -> List[int]:
        for i in range(1, len(nums)):
            key = nums[i]
            j = i - 1
            while j >= 0 and nums[j] > key:
                nums[j + 1] = nums[j]
                j -= 1
            nums[j + 1] = key
        return nums`,
      cpp: `class Solution {
public:
    vector<int> sortArray(vector<int>& nums) {
        for (int i = 1; i < nums.size(); i++) {
            int key = nums[i];
            int j = i - 1;
            while (j >= 0 && nums[j] > key) {
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = key;
        }
        return nums;
    }
};`,
      java: `class Solution {
    public int[] sortArray(int[] nums) {
        for (int i = 1; i < nums.length; i++) {
            int key = nums[i];
            int j = i - 1;
            while (j >= 0 && nums[j] > key) {
                nums[j + 1] = nums[j];
                j--;
            }
            nums[j + 1] = key;
        }
        return nums;
    }
}` }
  },
  {
    name: 'LRU Cache — class design (operations list)', entry: 'LRUCache',
    args: '["LRUCache", "put", "put", "get", "put", "get", "put", "get", "get", "get"]\n[[2], [1, 1], [2, 2], [1], [3, 3], [2], [4, 4], [1], [3], [4]]',
    expected: '[null, null, null, 1, null, -1, null, -1, 3, 4]',
    gen: 'n => [["LRUCache"].concat(Array.from({length: n}, () => "put")), [[n]].concat(Array.from({length: n}, (_, i) => [i, i]))]', sizes: '8, 16, 32, 64, 128, 256, 512',
    a: { label: 'Linked-hash LRU', js: '',
      py: `class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.cache = collections.OrderedDict()      # oldest first

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.cap:
            self.cache.popitem(last=False)`,
      cpp: `class LRUCache {
    int cap;
    list<pair<int, int>> order;                       // front = most recently used
    unordered_map<int, list<pair<int, int>>::iterator> where;
public:
    LRUCache(int capacity) {
        cap = capacity;
    }
    int get(int key) {
        if (!where.count(key)) return -1;
        order.splice(order.begin(), order, where[key]);
        return where[key]->second;
    }
    void put(int key, int value) {
        if (where.count(key)) {
            where[key]->second = value;
            order.splice(order.begin(), order, where[key]);
            return;
        }
        if ((int)order.size() == cap) {
            where.erase(order.back().first);
            order.pop_back();
        }
        order.push_front({key, value});
        where[key] = order.begin();
    }
};`,
      java: `class LRUCache {
    private final int cap;
    private final LinkedHashMap<Integer, Integer> map = new LinkedHashMap<>();   // oldest first
    public LRUCache(int capacity) {
        cap = capacity;
    }
    public int get(int key) {
        if (!map.containsKey(key)) return -1;
        int v = map.remove(key);
        map.put(key, v);
        return v;
    }
    public void put(int key, int value) {
        if (map.containsKey(key)) map.remove(key);
        else if (map.size() == cap) map.remove(map.keySet().iterator().next());
        map.put(key, value);
    }
}` }
  },
  {
    name: 'Maximum subarray — whole program that reads cin / Scanner', entry: 'main', program: true,
    args: '9\n1 2 7 -4 3 2 -10 9 1', expected: '11',
    gen: 'n => [n + "\\n" + Array.from({length: n}, (_, i) => (i * 7) % 13 - 6).join(" ")]', sizes: '8, 16, 32, 64, 128, 256, 512',
    a: { label: 'Kadane (reads input)', js: '',
      py: `n = int(input())
a = list(map(int, input().split()))

best = cur = a[0]
cur = 0
for x in a:
    cur = max(x, cur + x)
    best = max(best, cur)
print(best)`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    long long best = a[0], cur = 0;
    for (int i = 0; i < n; i++) {
        cur = max((long long)a[i], cur + a[i]);
        best = max(best, cur);
    }
    cout << best << endl;
    return 0;
}`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = sc.nextInt();

        long best = a[0], cur = 0;
        for (int i = 0; i < n; i++) {
            cur = Math.max(a[i], cur + a[i]);
            best = Math.max(best, cur);
        }
        System.out.println(best);
    }
}` }
  }
];
if (typeof module === 'object' && module.exports) module.exports = globalThis.DSA_EXAMPLES;
