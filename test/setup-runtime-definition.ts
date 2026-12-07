import { loadDefinitionFromEnvironment } from '../src/definition-contract/load-definition';

// Runtime tests require a trusted injected fixture. Public contract tests do not.
loadDefinitionFromEnvironment();
