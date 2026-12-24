p = "supabase/migrations/20261222000100_phase4_cart_orders.sql"
data = open(p, "rb").read()
old = b"\\\\."  # two backslashes + dot
new = b"\\" + b"."  # one backslash + dot
data2 = data.replace(old, new)
open(p, "wb").write(data2)
print("changed", data != data2, "count", data2.count(new))
EOF