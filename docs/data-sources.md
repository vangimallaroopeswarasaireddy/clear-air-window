# Clear Air Window — Data Sources

## 1. OpenAQ API

- API version: v3
- Base URL: https://api.openaq.org/v3
- Authentication: API key
- Data type: Monitoring station observations
- Test location: Chennai, India
- Search radius: 25 km

### Collected parameters

- PM2.5
- PM10
- Nitrogen dioxide (NO₂)
- Sulphur dioxide (SO₂)
- Carbon monoxide (CO)
- Ozone (O₃)

### 2. Open-Meteo Air Quality API

- Base URL: https://air-quality-api.open-meteo.com/v1/air-quality
- Authentication: Not required for free non-commercial access
- Data type: Model-based air-quality forecasts
- Forecast request: Three days
- Temporal resolution: Hourly
- Timezone: UTC

Model forecasts are explicitly distinguished from actual station observations.

## 3. Data Normalization

The ingestion pipeline performs:

- Sensor-to-pollutant mapping.
- Standardized pollutant names.
- Measurement unit validation.
- Invalid and negative value filtering.
- Observation timestamp preservation.
- Ingestion timestamp recording.
- Data freshness classification.
- Future forecast filtering.
- Data source identification.

## 4. Preliminary Freshness Thresholds

| Status | Observation age |
|---|---|
| FRESH | 0–60 minutes |
| STALE | Above 60 and up to 360 minutes |
| EXPIRED | Above 360 minutes |
| INVALID | Future observation timestamp |

## 5. Day 1 Testing Results

Date: December 17, 2026

| Metric | Result |
|---|---:|
| Monitoring stations retrieved | 13 |
| Normalized observations | 54 |
| Future forecast hours | 59 |
| Fresh observations | 0 |
| Stale observations | 38 |
| Expired observations | 16 |
| Invalid timestamps | 0 |

Both external API integrations and the initial normalization pipeline were successfully tested locally.

## 6. Limitations

- Some monitoring stations contain historical or outdated observations.
- Not all stations provide every pollutant.
- Model estimates are not direct monitoring station measurements.
- Data freshness does not represent medical safety.
- Final storage schema and confidence algorithm integration are pending.

## 7. Planned AWS Integration

- AWS Region: ap-southeast-2 (Sydney)
- Storage: Amazon DynamoDB
- Processing: AWS Lambda
- Scheduled ingestion: Amazon EventBridge

Cloud integration is pending.

## 8. References

- OpenAQ: https://openaq.org/
- OpenAQ Documentation: https://docs.openaq.org/
- Open-Meteo Air Quality Documentation: https://open-meteo.com/en/docs/air-quality-api