# PackTrack

A local-only classroom pencil checkout module, separate from the hall-pass history. Open Pencil Station in the teacher sidebar and use Open student window in the same Chrome or Edge browser profile. Snap the two windows side by side. This first version does not synchronize pencil records to paired devices or student Chromebooks. Keep teacher controls away from students; this is a supervised station, not a secure kiosk. Existing student PINs may be required.

Defaults: ten issues per class per calendar day, one per student per day, three per student per Monday–Sunday week, no monthly limit. Zero is unlimited for individual allowances only. Teacher exceptions still require available supply. Returns do not replenish the issue cap. Void an accidental checkout to restore capacity. Separate localStorage data and export; no new network endpoint. Back up hall-pass and pencil data separately. No real student records belong in the public repository.

## Classroom profile

Each teacher uses their own browser profile/device. Wolf Lake Middle School and royal blue are the default school settings. Teacher name, room, subject, welcome, instructions and school color are editable. Approved logo images can be uploaded locally and are resized before storage; no logo or personal classroom profile is uploaded to GitHub. The official athletics page is linked as a possible source, not a license or endorsement. Profile settings are included in the separate pencil backup. Teachers sharing the same browser profile share data; this is not a multi-account system.

PackTrack reminds teachers on teacher pages when either relevant backup has not been downloaded in seven days. Backups are separate; pencil restore is not yet implemented. Store downloads securely. Static hosting uses build/ with an SPA fallback; the original TURN API is not available on a static-only host, so cross-device connections may fail on restricted networks.
