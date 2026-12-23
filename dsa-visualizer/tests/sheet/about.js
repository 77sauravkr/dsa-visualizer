// One line per solved problem: difficulty (1 easy, 2 medium, 3 hard) and what it asks, in our own words.
module.exports = Object.fromEntries(`
arr-largest|1|Return the biggest value in the array.
arr-second-largest|1|Return the second biggest distinct value, or -1 if there is none.
arr-is-sorted|1|Say whether the values never go down from left to right.
arr-remove-dups|1|The array is sorted. Keep one copy of each value at the front and return how many there are.
arr-left-rotate|1|Move every value k places to the left; values that fall off come back at the end.
arr-move-zeroes|1|Push all zeroes to the end and keep the order of the rest.
arr-linear-search|1|Return the first position of the target, or -1.
arr-union-sorted|1|Join two sorted arrays into one sorted array without repeats.
arr-missing-number|1|The array holds 0..n with one number missing. Find it.
arr-max-consecutive-ones|1|Return the length of the longest run of 1s.
arr-single-number|1|Every value appears twice except one. Return that one.
arr-longest-subarray-sum-k|2|Return the length of the longest stretch whose sum is k.
arr-sort-colors|2|Sort an array that holds only 0, 1 and 2, in one pass.
arr-majority-element|1|One value fills more than half of the array. Return it.
arr-stock-buy-sell|1|Buy once and sell once later. Return the biggest profit, or 0.
arr-rearrange-by-sign|2|Place positive and negative values in turns, keeping their order, positive first.
arr-leaders|1|A leader is bigger than everything to its right. Return all leaders.
arr-longest-consecutive|2|Return the length of the longest run of numbers like 4, 5, 6, in any order in the array.
arr-set-matrix-zeroes|2|Where a cell is 0, turn its whole row and column into 0.
arr-rotate-matrix|2|Turn a square grid a quarter turn clockwise.
arr-subarray-sum-k|2|Count the stretches whose sum is exactly k.
arr-pascal-triangle|1|Build the first n rows of Pascal's triangle.
arr-merge-intervals|2|Join all intervals that overlap.
arr-count-inversions|3|Count the pairs where an earlier value is bigger than a later one.
arr-pow|2|Raise x to the power n without multiplying n times.
arr-majority-element-2|2|Return the values that appear in more than a third of the array.
arr-three-sum|2|Return all different triples that add up to 0.
str-longest-unique-substring|2|Return the length of the longest piece without a repeated letter.
ll-reverse|1|Turn the list around so the last node comes first.
ll-middle|1|Return the middle node; with two middles, the second.
ll-merge-two-sorted|1|Join two sorted lists into one sorted list.
ll-remove-nth-from-end|2|Remove the node that is n-th from the end.
ll-palindrome|1|Say whether the list reads the same from both ends.
tree-max-depth|1|Return how many levels the tree has.
tree-inorder|1|List the values in the order left, node, right.
tree-level-order|2|List the values level by level.
tree-invert|1|Swap left and right at every node.
tree-has-path-sum|1|Is there a path from the root to a leaf that adds up to the target?
sort-bubble-vs-merge|1|Sort the array: neighbour swaps against split and merge.
sort-selection-vs-quick|2|Sort the array: pick the smallest each time against partitioning.
bs-lower-bound|1|Return the first position whose value is not smaller than x.
bs-first-last-position|2|Return the first and last position of the target, or [-1, -1].
bs-search-rotated|2|A sorted array was rotated. Find the target's position.
bs-find-min-rotated|2|A sorted array was rotated. Return its smallest value.
bs-peak-element|2|Return a position whose value is bigger than its neighbours.
bs-sqrt|1|Return the square root, rounded down.
bs-koko-bananas|2|Find the slowest eating speed that still finishes all piles in h hours.
bs-ship-capacity|2|Find the smallest ship that carries all packages, in order, within the given days.
bs-aggressive-cows|3|Place the cows in stalls so that the closest two are as far apart as possible.
bs-median-two-sorted|3|Return the median of two sorted arrays taken together.
str-reverse-words|2|Reverse the order of the words and tidy the spaces.
str-largest-odd|1|Cut digits off the end until the number is odd.
str-longest-common-prefix|1|Return the longest beginning that all words share.
str-isomorphic|1|Can the letters of one word be swapped one for one to give the other?
str-valid-anagram|1|Do both words use the same letters the same number of times?
str-valid-parentheses|1|Is every bracket closed by the right one in the right order?
str-longest-palindrome|2|Return the longest piece that reads the same both ways.
str-roman-to-int|1|Turn a Roman number into a normal one.
rec-subsets|2|Return every subset of the values.
rec-subsets-dup|2|Return every subset once, although values repeat.
rec-combination-sum|2|Return all groups that add up to the target; values can be reused.
rec-permutations|2|Return every order of the values.
rec-generate-parentheses|2|Return all correct arrangements of n bracket pairs.
rec-letter-combinations|2|Return every word that the pressed phone keys could spell.
rec-n-queens|3|Count the ways to place n queens that do not attack each other.
rec-kth-permutation|3|Return the k-th order of 1..n without building the others.
rec-palindrome-partitioning|2|Cut the word so that every piece is a palindrome. Return all ways.
rec-word-search|2|Can the word be traced through neighbouring cells of the grid?
stk-next-greater|1|For each value, return the next bigger value to its right, or -1.
stk-daily-temperatures|2|For each day, return how many days until a warmer one.
stk-largest-rectangle|3|Return the area of the largest rectangle under the bars.
win-sliding-window-max|3|Return the largest value in every window of size k.
win-trapping-rain-water|3|Return how much rain stays between the walls.
win-container-most-water|2|Pick two walls that hold the most water between them.
win-char-replacement|2|Change at most k letters. How long can a run of one letter get?
win-max-consecutive-ones-3|2|Flip at most k zeroes. How long can a run of 1s get?
win-fruit-baskets|2|Return the longest stretch that holds only two kinds of fruit.
win-two-sum-sorted|1|The array is sorted. Return the two positions that add up to the target.
win-substrings-abc|2|Count the pieces that contain a, b and c.
stk-remove-k-digits|2|Remove k digits so that the number left is as small as possible.
stk-sum-subarray-mins|2|Add up the smallest value of every stretch.
stk-asteroid-collision|2|Positive rocks fly right, negative ones left, and the bigger survives. What is left?
gr-assign-cookies|1|Give cookies that are big enough to as many children as possible.
gr-jump-game|2|Can you reach the last position with the allowed jumps?
gr-jump-game-2|2|Return the fewest jumps to the last position.
gr-non-overlapping-intervals|2|Return how many intervals you must remove so that none overlap.
gr-min-platforms|2|Return how many platforms the station needs.
gr-candy|3|Give out as few candies as possible while higher scores beat their neighbours.
gr-min-coins|1|Return the fewest coins for the amount, using 1, 2, 5, 10 and larger notes.
bit-count-set-bits|1|Count the 1s in the binary form.
bit-power-of-two|1|Is the number a power of two?
bit-single-number-2|2|Every value appears three times except one. Return that one.
bit-divide|2|Divide without using division or multiplication.
math-gcd|1|Return the largest number that divides both.
math-count-primes|2|Count the primes below n.
bit-xor-to-n|1|Return 1 XOR 2 XOR ... XOR n.
dp-climb-stairs|1|Count the ways up when you take 1 or 2 stairs at a time.
dp-house-robber|2|Take the most money without taking from two neighbours.
dp-frog-jump|2|Jump 1 or 2 stones; a jump costs the height difference. Return the lowest cost.
dp-min-path-sum|2|Go right or down through the grid with the lowest total.
dp-unique-paths|2|Count the routes from corner to corner, moving right or down.
dp-lis|2|Return the length of the longest rising sequence; gaps are allowed.
dp-edit-distance|3|Return the fewest inserts, deletes and changes between two words.
dp-knapsack|2|Fill the bag with the most value; each item can be used once.
dp-coin-change|2|Return the fewest coins that make the amount, or -1.
dp-subset-sum|2|Can some of the numbers add up to the target?
dp-partition-equal-subset|2|Can the numbers be split into two groups with the same sum?
dp-max-product-subarray|2|Return the largest product of a stretch.
dp-longest-palindromic-subsequence|2|Return the length of the longest palindrome you can keep by deleting letters.
dp-word-break|2|Can the text be cut into words from the dictionary?
dp-decode-ways|2|1 is A, 26 is Z. In how many ways can the digits be read?
gph-number-of-islands|2|Count the groups of land cells that touch.
gph-flood-fill|1|Recolour the start cell and everything of the same colour connected to it.
gph-rotting-oranges|2|Rot spreads to neighbours every minute. When is all fruit rotten, or -1?
gph-provinces|2|Count the groups of connected cities.
gph-cycle-undirected|2|Does the graph contain a loop?
gph-course-schedule|2|Can all courses be finished, given what each one needs first?
gph-shortest-path-unweighted|2|Return the fewest roads between two towns.
gph-dijkstra|2|Return the shortest distance from the start to every town.
heap-kth-largest|2|Return the k-th largest value.
heap-top-k-frequent|2|Return the k values that appear most often.
hash-group-anagrams|2|Put words that use the same letters together.
mat-spiral|2|Read the grid in a spiral from the outside in.
mat-search-2d|2|Rows and columns are sorted. Is the target in the grid?
`.trim().split('\n').map(l => { const [id, diff, text] = l.split('|'); return [id, { diff: +diff, text }]; }));
