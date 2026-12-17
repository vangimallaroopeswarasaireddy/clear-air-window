"""AWS Lambda Mangum entrypoint for Clear Air Window API."""

from mangum import Mangum

from backend.api.main import app

handler = Mangum(app, lifespan="off")
