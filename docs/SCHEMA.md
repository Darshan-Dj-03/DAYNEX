# Relational schema

Workspace owns dated Day snapshots, Template snapshots, Task, FocusSession, Xp, Reward and NotificationEvent records. Day has a unique workspace/date pair. Template has a unique workspace/name pair. Node belongs to a day or template and supports a self-referencing parent, timing, color, priority, recurrence and saved coordinates. Copying remaps parent IDs and resets completion.

Tasks hold due and reminder timestamps, category, tags and recurrence. FocusSession records completed minutes and optional activity references. Xp is a ledger with a unique workspace/source pair. Reward stores cost and redemption time. NotificationEvent has a unique workspace/key pair. Delivery has a unique event/channel pair, status, attempts and next attempt time.

The canonical schema and generated SQL are in apps/server/prisma. This version uses a single local workspace. Account and device enrollment tables are not implemented.
