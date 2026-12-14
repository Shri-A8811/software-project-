from sqlalchemy import Column, Integer, String, Float, Text
from sqlalchemy.orm import relationship
from app.core.database import Base

class CropCategory(Base):
    __tablename__ = "crop_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    default_shelf_life_days = Column(Integer, default=7)
    standard_loss_rate_pct = Column(Float, default=5.0)  # Baseline loss rate under standard conditions
    perishability_tier = Column(String(30), default="Medium", nullable=False)
    ideal_storage_temp = Column(String(50), default="Ambient (18-22°C)")

    harvests = relationship("Harvest", back_populates="category_rel")
