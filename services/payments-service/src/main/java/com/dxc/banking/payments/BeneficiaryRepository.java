package com.dxc.banking.payments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BeneficiaryRepository extends JpaRepository<Beneficiary, Long> {
    List<Beneficiary> findAllByOwnerUsernameOrderByIdDesc(String ownerUsername);
    Optional<Beneficiary> findByIdAndOwnerUsername(Long id, String ownerUsername);
}
