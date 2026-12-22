"""Initial awards schema."""
from alembic import op
import sqlalchemy as sa
revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("members", sa.Column("id",sa.Integer,primary_key=True), sa.Column("name",sa.String(120),nullable=False), sa.Column("email",sa.String(254),nullable=False,unique=True), sa.Column("password_hash",sa.String(255),nullable=False), sa.Column("admin",sa.Boolean,nullable=False), sa.Column("active",sa.Boolean,nullable=False))
    op.create_table("rounds", sa.Column("id",sa.Integer,primary_key=True), sa.Column("title",sa.String(160),nullable=False), sa.Column("kind",sa.String(20),nullable=False), sa.Column("status",sa.String(20),nullable=False), sa.Column("created_at",sa.DateTime(timezone=True),nullable=False), sa.Column("closed_at",sa.DateTime(timezone=True)), sa.CheckConstraint("status IN ('draft','open','closed')"), sa.CheckConstraint("kind IN ('weekly','championship')"))
    op.create_table("candidates", sa.Column("id",sa.Integer,primary_key=True), sa.Column("round_id",sa.Integer,sa.ForeignKey("rounds.id"),nullable=False), sa.Column("member_id",sa.Integer,sa.ForeignKey("members.id"),nullable=False), sa.Column("category",sa.String(20),nullable=False), sa.UniqueConstraint("round_id","member_id","category"), sa.CheckConstraint("category IN ('speaker','evaluator')"))
    op.create_table("ballots", sa.Column("id",sa.Integer,primary_key=True), sa.Column("round_id",sa.Integer,sa.ForeignKey("rounds.id"),nullable=False), sa.Column("voter_id",sa.Integer,sa.ForeignKey("members.id"),nullable=False), sa.Column("speaker_id",sa.Integer,sa.ForeignKey("candidates.id"),nullable=False), sa.Column("evaluator_id",sa.Integer,sa.ForeignKey("candidates.id"),nullable=False), sa.Column("created_at",sa.DateTime(timezone=True),nullable=False), sa.UniqueConstraint("round_id","voter_id"))

def downgrade():
    for table in ("ballots","candidates","rounds","members"):
        op.drop_table(table)
