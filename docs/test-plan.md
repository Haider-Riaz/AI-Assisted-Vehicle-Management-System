# Test plan

Each ID matches the name or description of an automated test. `T-PAG` is in `backend/tests`, `T-WEB` is in `frontend/tests`.

## Pages (NFR1)

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-PAG-01 | Send the app | Known and unknown page addresses | Four addresses | App with a strict content policy | Browser protection | Valid |
| T-PAG-02 | Send the app | API and asset addresses | Two missing addresses | Error 404 | Clear errors | Invalid |
| T-PAG-03 | Send the app | Other method | POST | Error 405 | Input check | Invalid |
| T-PAG-04 | Send the app | Pages not built | Any address | Error 404 | Deliberate failure | Invalid |
| T-PAG-05 | Health | Server and database running | Request | "ok" | Monitoring | Valid |

## Front end

| ID | Requirement/Function | Partition | Inputs | Expected outputs | Description | Valid/invalid |
| --- | --- | --- | --- | --- | --- | --- |
| T-WEB-70 | First page | Server running | Open the app | Says that the server and database are running | Normal use | Valid |
| T-WEB-71 | First page | Server error, no connection | Two failed requests | Says how to fix it | Deliberate failure | Invalid |
