# Recovery experiment for appointments

This workflow compares the .NET 10 `develop` baseline at `865d655c9f73ae62588e0d3c34c78dd8780e35a7` with the .NET 11 appointments pilot. It publishes self-contained packages and runs them in isolated Lambda Runtime Interface Emulators with a disposable MongoDB container.

The scenario writes one synthetic appointment through each runtime, reads the baseline record in .NET 11, stops the .NET 11 candidate, then reads both records through .NET 10. It also verifies that another synthetic tenant receives 404 for both IDs.

The baseline fixture replaces `appsettings.json` with synthetic values before startup so the historical parameter-store names cannot trigger access to AWS. The candidate staging tool likewise writes synthetic settings. The workflow has no AWS credentials and does not create AWS resources.

The .NET 10 package uses a custom self-contained bootstrap in the Lambda emulator. The test checks application data compatibility and tenant filtering. It does not validate the AWS-managed .NET 10 runtime, Lambda deployment, real credentials, or an infrastructure rollback.
