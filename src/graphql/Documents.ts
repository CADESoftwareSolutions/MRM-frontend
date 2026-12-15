// Every ready file for the account, with its links and (for check stubs) what the reader found.
export const FETCH_DOCUMENT_LIBRARY = `
  query DocumentLibrary {
    storedFiles(status: "ready") {
      id
      purpose
      originalFilename
      contentType
      byteSize
      storageBackend
      createdAt
      createdBy {
        id
        username
      }
      attachments {
        id
        entityType
        entityId
        label
        documentKind
        createdAt
      }
      ingestJobs {
        id
        status
        errorMessage
        resultSummary
        updatedAt
      }
    }
  }
`;

// Just enough of each record to name it and show its basic info next to its documents.
export const FETCH_DOCUMENT_RECORDS = `
  query DocumentRecords {
    leases {
      id
      lessor
      lessee
      leaseType
      status
      effectiveDate
      primaryTermEndDate
      stateCode
      countyName
      acres
      royaltyFractionNumerator
      royaltyFractionDenominator
      royaltyPercent
      recordations {
        book
        volume
        page
        instrumentNumber
        recordingDate
      }
    }
    deeds {
      id
      documentType
      interestType
      effectiveDate
      stateCode
      countyName
      acres
      conveyanceParties {
        role
        name
        sortOrder
      }
      recordations {
        book
        volume
        page
        instrumentNumber
        recordingDate
      }
    }
    wells {
      id
      name
      leaseName
      wellNumber
      apiNumber
      operatorName
      fieldName
      stateCode
      countyName
    }
    parties {
      id
      nameFirst
      nameLast
      nameFull
      partyTypes
      email
      isActive
    }
  }
`;
